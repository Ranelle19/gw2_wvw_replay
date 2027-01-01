# Replay file, version 2

Gzipped JSON, named `*.replay.json.gz`. It holds what `parse()` reads from an arcdps log. Spikes, pressure and other analysis are not in it: the viewer works those out when it opens the file.

`core/replay-core.js` writes it (`encodeReplay`) and reads it (`decodeReplay`). The field lists there, `LISTS`, `TRACKS`, `SEG` and `MISSILE`, are the full schema. The encoder throws on a field the schema doesn't know, so new parser fields can't go missing unnoticed.

## Header

- `format`: always `gw2-wvw-replay`.
- `v`: raise it when an older viewer could not read the file. The viewer refuses newer versions and still reads version 1.
- `parser`: change it when `parse()` gives a different result for the same log. A server can use it to find files worth parsing again.
- `file`: the name of the log.

## Encoding

- Times are milliseconds from the start of the fight.
- A list of records is stored as one array per field, in schema order.
- `time` and `pos` fields are rounded first, then stored as the first value followed by the difference to the previous one. The differences are whole numbers, so rounding errors don't add up.
- `agent` fields hold an index into `agents`.
- `hp` and `br` are percent times 100, `fc` (facing) is times 100.
- Projectile paths are rebuilt from `start`, `segs` and `end`. `end` is null when the log has no removal event.

## Rounding

- Positions and effect sizes are rounded to whole game units.
- Facing is rounded to 0.01.
- Removed squad markers lose their position.

Everything else is exact.
