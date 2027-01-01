//! Builds maps/<key>-props.bin.gz from Gw2.dat and prints the map's water for src/js/map/water-data.js.
//!
//! Usage: map-extract <folder with Gw2.dat and Gw2-64.exe> <maps folder> <key>=<map file id>...
//!
//! The game's axes are x east, y north, z down. Packs keep positions in those axes.

use std::collections::hash_map::Entry;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::io::{Read, Write};
use std::path::Path;

use anyhow::{Context, Result, bail};
use gw2_dat::Archive;
use gw2_pf::{Array, Fcc, Image, PackFile, Schema, Value, schema_from_exe};
use rayon::prelude::*;

type Vec3 = [f32; 3];

/// Collision geometry is stored in units of 32 inches with z up.
const COLLISION_SCALE: Vec3 = [32.0, 32.0, -32.0];
/// How far simplification may move a surface, in inches as seen on the map. Each model gets one of these.
const ERRORS: [f32; 12] = [
    2.0, 3.0, 4.0, 6.0, 8.0, 12.0, 16.0, 24.0, 32.0, 48.0, 64.0, 96.0,
];
/// Triangles drawn per map: this many for each placed object, up to a limit older machines still handle.
const TRIANGLES_PER_OBJECT: usize = 420;
const MAX_TRIANGLES: usize = 5_000_000;
/// Objects smaller than this on the map are left out.
const MIN_SIZE: f32 = 48.0;
/// Objects at least this large are drawn at any distance.
const ALWAYS_SIZE: f32 = 500.0;
/// Set on materials of solid surfaces. Fire, rays, glows and distant stand-ins lack it.
const MATERIAL_SOLID: u64 = 0x800;
/// The untextured material of plain slabs and ramps, solid without the flag.
const PLAIN_MATERIAL: u32 = 46230;
/// Parts of the names artists gave the materials of plants.
const PLANT_NAMES: [&str; 6] = ["leaf", "leaves", "foliage", "branch", "bark", "frond"];

#[derive(Default, Clone)]
struct Mesh {
    vertices: Vec<Vec3>,
    indices: Vec<u32>,
    /// Colour textures, for guessing the category.
    textures: Vec<u32>,
    /// Mean colour of those textures, weighted by triangles.
    color: Vec3,
    /// Share of the triangles whose material is named after a part of a plant.
    foliage: f32,
}

#[derive(Clone, Copy)]
struct Placement {
    model: u32,
    position: Vec3,
    rotation: Vec3,
    scale: f32,
}

/// Categories as src/js/map/props.js draws them.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u8)]
enum Category {
    Building = 0,
    Rock = 1,
    Tree = 2,
    Detail = 3,
}

fn array<'a>(value: &Value<'a>, name: &str) -> Option<Array<'a>> {
    value.field(name)?.array()
}

fn items<'a>(value: &Value<'a>, name: &str) -> Vec<Value<'a>> {
    array(value, name)
        .map(|a| a.iter().collect())
        .unwrap_or_default()
}

fn vec3(value: &Value, name: &str) -> Option<Vec3> {
    value.field(name)?.floats()?.try_into().ok()
}

fn float(value: &Value, name: &str) -> Option<f32> {
    value.field(name)?.as_f32()
}

fn int(value: &Value, name: &str) -> Option<u64> {
    value.field(name)?.as_u64()
}

/// The bytes of an array of plain values, `size` bytes each.
fn bytes<'a>(pf: &'a PackFile, value: &Value, name: &str, size: usize) -> &'a [u8] {
    array(value, name)
        .and_then(|a| {
            pf.bytes()
                .get(a.data_offset()..a.data_offset() + a.len() * size)
        })
        .unwrap_or_default()
}

fn u32s(data: &[u8]) -> Vec<u32> {
    data.as_chunks()
        .0
        .iter()
        .map(|c| u32::from_le_bytes(*c))
        .collect()
}

fn u16s(data: &[u8]) -> Vec<u32> {
    data.as_chunks()
        .0
        .iter()
        .map(|c| u16::from_le_bytes(*c).into())
        .collect()
}

fn floats<const N: usize>(data: &[u8]) -> Vec<[f32; N]> {
    let all: Vec<f32> = data
        .as_chunks()
        .0
        .iter()
        .map(|c| f32::from_le_bytes(*c))
        .collect();
    all.as_chunks().0.to_vec()
}

fn bounds<'a>(points: impl IntoIterator<Item = &'a Vec3>) -> (Vec3, Vec3) {
    points
        .into_iter()
        .fold(([f32::MAX; 3], [f32::MIN; 3]), |(lo, hi), p| {
            (
                [0, 1, 2].map(|k| lo[k].min(p[k])),
                [0, 1, 2].map(|k| hi[k].max(p[k])),
            )
        })
}

fn size(mesh: &Mesh) -> f32 {
    let (lo, hi) = bounds(&mesh.vertices);
    (0..3).map(|k| hi[k] - lo[k]).fold(0.0, f32::max)
}

fn is_effect(material: &Value) -> bool {
    let flags = int(material, "materialFlags").unwrap_or(0);
    let file = material.field("filename").and_then(|f| f.file_id());
    flags != 0 && flags & MATERIAL_SOLID == 0 && file != Some(PLAIN_MATERIAL)
}

struct Game {
    dat: Archive,
    schema: Schema,
}

impl Game {
    fn open(dir: &Path) -> Result<Self> {
        let dat = Archive::open(dir.join("Gw2.dat"))?;
        let schema = schema_from_exe(&Image::parse(std::fs::read(dir.join("Gw2-64.exe"))?)?)?;
        Ok(Game { dat, schema })
    }

    fn pack(&self, id: u32) -> Option<PackFile> {
        PackFile::parse(self.dat.read(id).ok()?).ok()
    }

    fn chunk<'a>(&'a self, pf: &'a PackFile, name: &[u8; 4]) -> Option<Value<'a>> {
        Value::chunk(pf, &self.schema, &pf.chunk(Fcc::new(name))?)
    }

    /// The solid meshes of a model.
    fn model(&self, id: u32) -> Option<Mesh> {
        let pf = self.pack(id)?;
        let model = gw2_media::Model::parse(&pf, &self.schema)?;
        let effects: Vec<bool> = self
            .chunk(&pf, b"MODL")
            .and_then(|m| array(&m, "permutations")?.get(0))
            .map(|p| items(&p, "materials").iter().map(is_effect).collect())
            .unwrap_or_default();
        let mut out = Mesh::default();
        let mut weight = 0.0;
        for mesh in model.meshes.iter().filter(|m| m.visible) {
            if effects.get(mesh.material_index as usize) == Some(&true) {
                continue;
            }
            let base = out.vertices.len() as u32;
            out.vertices
                .extend(mesh.vertices.iter().map(|v| v.position));
            out.indices.extend(mesh.indices.iter().map(|i| i + base));
            let name = mesh.material_name.to_lowercase();
            if PLANT_NAMES.iter().any(|n| name.contains(n)) {
                out.foliage += mesh.indices.len() as f32;
            }
            let Some(texture) = mesh.material.diffuse else {
                continue;
            };
            out.textures.push(texture);
            let Some(image) = self
                .dat
                .read(texture)
                .ok()
                .and_then(|b| gw2_media::decode_texture(&b).ok())
            else {
                continue;
            };
            let count = (image.rgba.len() / 4).max(1) as f32;
            let area = mesh.indices.len() as f32;
            for (k, color) in out.color.iter_mut().enumerate() {
                let sum: f32 = image
                    .rgba
                    .iter()
                    .skip(k)
                    .step_by(4)
                    .map(|v| f32::from(*v))
                    .sum();
                *color += sum / count * area;
            }
            weight += area;
        }
        out.color = out.color.map(|c| c / f32::max(weight, 1.0));
        out.foliage /= out.indices.len().max(1) as f32;
        (!out.indices.is_empty()).then_some(out)
    }

    /// The boxes around each collision shape a model carries.
    fn collision_bounds(&self, id: u32) -> Vec<(Vec3, Vec3)> {
        let Some(pf) = self.pack(id) else {
            return Vec::new();
        };
        let Some(coll) = self.chunk(&pf, b"COLL") else {
            return Vec::new();
        };
        let meshes = items(&coll, "meshes");
        meshes
            .iter()
            .map(|m| bounds(&floats::<3>(bytes(&pf, m, "vertices", 12))))
            .collect()
    }
}

/// The props the map file places by hand.
fn props(prp2: &Value) -> Vec<Placement> {
    let placement = |model, v: &Value| {
        Some(Placement {
            model,
            position: vec3(v, "position")?,
            rotation: vec3(v, "rotation")?,
            scale: float(v, "scale")?,
        })
    };
    let mut out = Vec::new();
    for list in ["propArray", "propAnimArray", "propInstanceArray"] {
        for prop in items(prp2, list) {
            let Some(model) = prop.field("filename").and_then(|f| f.file_id()) else {
                continue;
            };
            out.extend(placement(model, &prop));
            out.extend(
                items(&prop, "transforms")
                    .iter()
                    .filter_map(|t| placement(model, t)),
            );
        }
    }
    out
}

/// Rocks and trees the game scatters over zones. The map file stores where they landed only as collision
/// shapes, so each shape is matched to the zone model that carries it. A shape without a match stands in
/// for its model, under an id no file has.
fn zone_objects(
    game: &Game,
    pf: &PackFile,
    models: &mut HashMap<u32, Mesh>,
) -> Option<Vec<Placement>> {
    let havk = game.chunk(pf, b"havk")?;
    let first = |list: &str, field: &str| -> Vec<Option<u32>> {
        items(&havk, list)
            .iter()
            .map(|v| u32s(bytes(pf, v, field, 4)).first().copied())
            .collect()
    };
    let geometries = first("geometries", "animations");
    let animations = first("animations", "collisionIndices");
    let collisions = items(&havk, "collisions");
    let shape = |geometry: usize| -> Option<Mesh> {
        let collision = collisions.get(
            animations
                .get((*geometries.get(geometry)?)? as usize)
                .copied()?? as usize,
        )?;
        let vertices = floats::<3>(bytes(pf, collision, "vertices", 12));
        Some(Mesh {
            vertices: vertices
                .into_iter()
                .map(|v| [0, 1, 2].map(|k| v[k] * COLLISION_SCALE[k]))
                .collect(),
            indices: u16s(bytes(pf, collision, "indices", 2)),
            ..Mesh::default()
        })
    };

    let mut ids = BTreeSet::new();
    for def in game
        .chunk(pf, b"zon2")
        .map(|z| items(&z, "zoneDefArray"))
        .unwrap_or_default()
    {
        for layer in items(&def, "layerDefArray") {
            ids.extend(
                items(&layer, "modelArray")
                    .iter()
                    .filter_map(|m| m.field("filename")?.file_id()),
            );
        }
    }
    let candidates: Vec<(u32, (Vec3, Vec3))> = ids
        .into_par_iter()
        .flat_map_iter(|id| game.collision_bounds(id).into_iter().map(move |b| (id, b)))
        .collect();

    let mut resolved: BTreeMap<usize, Option<u32>> = BTreeMap::new();
    let mut unmatched = 0;
    let mut out = Vec::new();
    for object in items(&havk, "zoneModels") {
        let geometry = int(&object, "geometryIndex")? as usize;
        let id = *resolved.entry(geometry).or_insert_with(|| {
            let shape = shape(geometry)?;
            let (lo, hi) = bounds(&shape.vertices);
            let tolerance = size(&shape) * 0.01 + 0.5;
            let near = |a: Vec3, b: Vec3| (0..3).all(|k| (a[k] - b[k]).abs() < tolerance);
            let found = candidates
                .iter()
                .find(|(id, b)| near(b.0, lo) && near(b.1, hi) && load(game, models, *id));
            Some(found.map(|c| c.0).unwrap_or_else(|| {
                unmatched += 1;
                let id = 0x8000_0000 | geometry as u32;
                models.insert(id, shape);
                id
            }))
        });
        let Some(model) = id else { continue };
        out.push(Placement {
            model,
            position: vec3(&object, "translate")?,
            rotation: vec3(&object, "rotate")?,
            scale: float(&object, "scale")?,
        });
    }
    eprintln!(
        "  {} zone objects of {} shapes, {unmatched} drawn as collision",
        out.len(),
        resolved.len()
    );
    Some(out)
}

fn load(game: &Game, models: &mut HashMap<u32, Mesh>, id: u32) -> bool {
    if let Entry::Vacant(entry) = models.entry(id) {
        let Some(mesh) = game.model(id) else {
            return false;
        };
        entry.insert(mesh);
    }
    true
}

/// Joins vertices at the same place, which files keep apart where normals or texture coordinates differ,
/// then drops triangles while surfaces stay within `error` inches of where they were.
fn simplify(mesh: &Mesh, error: f32) -> Mesh {
    let mut seen: HashMap<[i32; 3], u32> = HashMap::new();
    let mut vertices: Vec<Vec3> = Vec::new();
    let remap: Vec<u32> = mesh
        .vertices
        .iter()
        .map(|v| {
            *seen
                .entry(v.map(|c| (c * 16.0).round() as i32))
                .or_insert_with(|| {
                    vertices.push(*v);
                    vertices.len() as u32 - 1
                })
        })
        .collect();
    let mut triangles = BTreeSet::new();
    let mut indices = Vec::new();
    for t in mesh.indices.as_chunks::<3>().0 {
        let t = t.map(|i| remap[i as usize]);
        let mut key = t;
        key.sort_unstable();
        if key[0] != key[1] && key[1] != key[2] && triangles.insert(key) {
            indices.extend(t);
        }
    }
    let data: &[u8] = meshopt::typed_to_bytes(&vertices);
    let adapter = meshopt::VertexDataAdapter::new(data, 12, 0).expect("tightly packed positions");
    let options = meshopt::SimplifyOptions::ErrorAbsolute | meshopt::SimplifyOptions::Prune;
    let indices = meshopt::simplify(&indices, &adapter, 0, error, options, None);

    let mut used: HashMap<u32, u32> = HashMap::new();
    let mut kept = Vec::new();
    let indices = indices
        .into_iter()
        .map(|i| {
            *used.entry(i).or_insert_with(|| {
                kept.push(vertices[i as usize]);
                kept.len() as u32 - 1
            })
        })
        .collect();
    Mesh {
        vertices: kept,
        indices,
        ..mesh.clone()
    }
}

/// Picks how far to simplify each model so that the map stays within the triangle budget. An error weighs
/// as its square over the area the model covers, most on buildings with their stairs and floors, least on
/// trees and small details.
fn fit(
    models: &HashMap<u32, Mesh>,
    placed: &[Placement],
    categories: &HashMap<u32, Category>,
) -> BTreeMap<u32, Mesh> {
    let mut usage: BTreeMap<u32, (f32, usize)> = BTreeMap::new();
    for p in placed {
        let entry = usage.entry(p.model).or_default();
        *entry = (entry.0.max(p.scale), entry.1 + 1);
    }
    let options: Vec<(u32, usize, f32, Vec<Mesh>)> = usage
        .into_par_iter()
        .filter_map(|(id, (scale, count))| {
            let mesh = &models[&id];
            let weight = match categories[&id] {
                Category::Building => 1.0,
                Category::Rock => 0.3,
                Category::Tree | Category::Detail => 0.1,
            };
            let area = (size(mesh) * scale).powi(2) * weight;
            let levels = ERRORS
                .iter()
                .map(|e| simplify(mesh, e / scale))
                .filter(|m| !m.indices.is_empty());
            let levels: Vec<Mesh> = levels.collect();
            (!levels.is_empty()).then_some((id, count, area, levels))
        })
        .collect();
    let pick = |price: f32| -> Vec<&Mesh> {
        options
            .iter()
            .map(|(_, _, area, levels)| {
                let cost = |(level, mesh): (usize, &Mesh)| {
                    ERRORS[level].powi(2) * area + price * mesh.indices.len() as f32
                };
                levels
                    .iter()
                    .enumerate()
                    .min_by(|a, b| cost(*a).total_cmp(&cost(*b)))
                    .unwrap()
                    .1
            })
            .collect()
    };
    let drawn = |picked: &[&Mesh]| -> usize {
        picked
            .iter()
            .zip(&options)
            .map(|(m, o)| m.indices.len() / 3 * o.1)
            .sum()
    };
    let budget = (placed.len() * TRIANGLES_PER_OBJECT).min(MAX_TRIANGLES);
    let (mut low, mut high) = (-20.0f32, 40.0f32);
    for _ in 0..32 {
        let middle = (low + high) / 2.0;
        if drawn(&pick(middle.exp2())) > budget {
            low = middle
        } else {
            high = middle
        }
    }
    options
        .iter()
        .zip(pick(high.exp2()))
        .map(|(o, m)| (o.0, m.clone()))
        .collect()
}

/// What earlier packs say about models: the category, and whether it is always drawn.
#[derive(Default)]
struct Known {
    categories: HashMap<u32, Category>,
    always: HashMap<u32, bool>,
}

impl Known {
    fn read(dir: &Path) -> Result<Self> {
        let mut out = Known::default();
        for entry in std::fs::read_dir(dir)? {
            let path = entry?.path();
            if path.to_string_lossy().ends_with("-props.bin.gz") {
                out.add(&path).with_context(|| path.display().to_string())?;
            }
        }
        Ok(out)
    }

    fn add(&mut self, path: &Path) -> Result<()> {
        let mut b = Vec::new();
        flate2::read::GzDecoder::new(std::fs::File::open(path)?).read_to_end(&mut b)?;
        let u32_at = |p: usize| u32::from_le_bytes(b[p..p + 4].try_into().unwrap()) as usize;
        let (models, placed) = (u32_at(4), u32_at(8));
        let mut at = 12;
        for _ in 0..models {
            at += 32 + (u32_at(at) + u32_at(at + 4)) * 6;
        }
        let model_of = u16s(&b[at..at + placed * 2]);
        let always = &b[at + placed * 2..at + placed * 3];
        at += placed * 3;
        let categories = &b[at..at + models];
        at = (at + models).next_multiple_of(4);
        let ids = u32s(&b[at..at + models * 4]);
        for (id, category) in ids.iter().zip(categories) {
            let category = match category {
                0 => Category::Building,
                1 => Category::Rock,
                2 => Category::Tree,
                _ => Category::Detail,
            };
            self.categories.insert(*id, category);
        }
        for (model, always) in model_of.iter().zip(always) {
            *self.always.entry(ids[*model as usize]).or_default() |= *always != 0;
        }
        Ok(())
    }
}

/// Categories for models no earlier pack holds: the one most models with the same textures have, else a
/// guess from size and colour.
fn categorise(models: &HashMap<u32, Mesh>, known: &Known) -> HashMap<u32, Category> {
    let mut votes: HashMap<u32, [u32; 4]> = HashMap::new();
    for (id, mesh) in models {
        if let Some(category) = known.categories.get(id) {
            mesh.textures
                .iter()
                .for_each(|t| votes.entry(*t).or_default()[*category as usize] += 1);
        }
    }
    models
        .iter()
        .map(|(id, mesh)| {
            let guess = || {
                let mut sum = [0; 4];
                for vote in mesh.textures.iter().filter_map(|t| votes.get(t)) {
                    (0..4).for_each(|k| sum[k] += vote[k]);
                }
                let best = (0..4).max_by_key(|k| (sum[*k], 4 - k)).unwrap_or(0);
                let [r, g, b] = mesh.color;
                match best {
                    _ if id >> 31 == 1 => Category::Rock,
                    0 if sum[0] > 0 => Category::Building,
                    1 => Category::Rock,
                    2 => Category::Tree,
                    3 => Category::Detail,
                    _ if g > r && g > b * 1.2 => Category::Tree,
                    _ if size(mesh) > 200.0 => Category::Building,
                    _ => Category::Detail,
                }
            };
            let category = match known.categories.get(id) {
                _ if mesh.foliage > 0.4 => Category::Tree,
                Some(category) => *category,
                None => guess(),
            };
            (*id, category)
        })
        .collect()
}

/// Writes a pack in the layout loadProps() in src/js/map/props.js reads.
fn encode(
    models: &BTreeMap<u32, Mesh>,
    placed: &[Placement],
    categories: &HashMap<u32, Category>,
    known: &Known,
) -> Result<Vec<u8>> {
    let index: HashMap<u32, u16> = models
        .keys()
        .enumerate()
        .map(|(i, id)| (*id, i as u16))
        .collect();
    if models.len() > usize::from(u16::MAX) {
        bail!("too many models");
    }
    let mut out = b"GWP2".to_vec();
    out.extend((models.len() as u32).to_le_bytes());
    out.extend((placed.len() as u32).to_le_bytes());
    for (id, mesh) in models {
        if mesh.vertices.len() > usize::from(u16::MAX) {
            bail!("model {id} still has {} vertices", mesh.vertices.len());
        }
        let (lo, hi) = bounds(&mesh.vertices);
        let step = [0, 1, 2].map(|k| ((hi[k] - lo[k]) / 65535.0).max(1e-9));
        out.extend((mesh.vertices.len() as u32).to_le_bytes());
        out.extend((mesh.indices.len() as u32 / 3).to_le_bytes());
        lo.iter()
            .chain(&step)
            .for_each(|v| out.extend(v.to_le_bytes()));
        for v in &mesh.vertices {
            (0..3).for_each(|k| {
                out.extend((((v[k] - lo[k]) / step[k]).round() as u16).to_le_bytes())
            });
        }
        mesh.indices
            .iter()
            .for_each(|i| out.extend((*i as u16).to_le_bytes()));
    }
    placed
        .iter()
        .for_each(|p| out.extend(index[&p.model].to_le_bytes()));
    for p in placed {
        let large = size(&models[&p.model]) * p.scale >= ALWAYS_SIZE;
        out.push(known.always.get(&p.model).copied().unwrap_or(large).into());
    }
    out.extend(models.keys().map(|id| categories[id] as u8));
    out.resize(out.len().next_multiple_of(4), 0);
    models.keys().for_each(|id| out.extend(id.to_le_bytes()));
    for p in placed {
        p.position
            .iter()
            .chain(&p.rotation)
            .chain([&p.scale])
            .for_each(|v| out.extend(v.to_le_bytes()));
    }
    Ok(out)
}

/// The map's water as a JavaScript literal: x, y south and height, the axes the packs unfold to.
fn water(game: &Game, pf: &PackFile) -> String {
    const WIDTH: u64 = 3754497599;
    let point = |x: f32, y: f32| format!("[{},{}]", x.round(), -y.round());
    let mut parts = Vec::new();
    if let Some(watr) = game.chunk(pf, b"watr") {
        if int(&watr, "waterFlags").unwrap_or(0) & 1 != 0 {
            parts.push(format!(
                "plane:{}",
                -float(&watr, "waterPlaneZ").unwrap_or(0.0).round() + 0.0
            ));
        }
        let pools: Vec<String> = items(&watr, "waterSurfaces")
            .iter()
            .map(|s| {
                let outline = floats::<2>(bytes(pf, s, "vertices", 8));
                let outline: Vec<String> = outline.iter().map(|p| point(p[0], p[1])).collect();
                format!(
                    "{{h:{},p:[{}]}}",
                    -float(s, "waterSurfaceZ").unwrap_or(0.0).round(),
                    outline.join(",")
                )
            })
            .collect();
        if !pools.is_empty() {
            parts.push(format!("pools:[{}]", pools.join(",")));
        }
    }
    let rivers: Vec<String> = game
        .chunk(pf, b"rive")
        .map(|r| items(&r, "rivers"))
        .unwrap_or_default()
        .iter()
        .filter_map(|river| {
            let width = items(river, "properties")
                .iter()
                .find(|p| int(p, "type") == Some(WIDTH))
                .and_then(|p| int(p, "val"))?;
            let points = floats::<3>(bytes(pf, river, "points", 12));
            let points: Vec<String> = points
                .iter()
                .map(|p| format!("[{},{},{}]", p[0].round(), -p[1].round(), -p[2].round()))
                .collect();
            let lava = river
                .field("name")
                .and_then(|n| n.as_str())
                .is_some_and(|n| n.starts_with("Lava"));
            let lava = if lava { "lava:1," } else { "" };
            Some(format!(
                "{{{lava}w:{},p:[{}]}}",
                f32::from_bits(width as u32).round(),
                points.join(",")
            ))
        })
        .collect();
    if !rivers.is_empty() {
        parts.push(format!("rivers:[{}]", rivers.join(",")));
    }
    format!("{{{}}}", parts.join(","))
}

fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [dir, maps, wanted @ ..] = &args[..] else {
        bail!("usage: map-extract <game folder> <maps folder> <key>=<map file id>...");
    };
    let (game, maps) = (Game::open(Path::new(dir))?, Path::new(maps));
    let known = Known::read(maps)?;
    for map in wanted {
        let (key, id) = map
            .split_once('=')
            .context("maps are given as key=file id")?;
        let pf = game
            .pack(id.parse()?)
            .with_context(|| format!("cannot read map file {id}"))?;
        eprintln!("{key}");
        let mut placed = props(&game.chunk(&pf, b"prp2").context("the map has no props")?);
        let ids: BTreeSet<u32> = placed.iter().map(|p| p.model).collect();
        let mut models: HashMap<u32, Mesh> = ids
            .par_iter()
            .filter_map(|id| Some((*id, game.model(*id)?)))
            .collect();
        placed.extend(zone_objects(&game, &pf, &mut models).unwrap_or_default());

        placed.retain(|p| {
            models
                .get(&p.model)
                .is_some_and(|m| size(m) * p.scale >= MIN_SIZE)
        });
        let categories = categorise(&models, &known);
        let models = fit(&models, &placed, &categories);
        placed.retain(|p| models.contains_key(&p.model));

        let data = encode(&models, &placed, &categories, &known)?;
        let mut gz = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::best());
        gz.write_all(&data)?;
        let gz = gz.finish()?;
        let triangles: usize = placed
            .iter()
            .map(|p| models[&p.model].indices.len() / 3)
            .sum();
        eprintln!(
            "  {} models, {} placed, {triangles} triangles drawn, {} KB",
            models.len(),
            placed.len(),
            gz.len() / 1024
        );
        std::fs::write(maps.join(format!("{key}-props.bin.gz")), gz)?;
        println!("  {key}:{},", water(&game, &pf));
    }
    Ok(())
}
