let input: HTMLInputElement;

/** Asks for a folder and returns its files. Never returns when the person cancels. */
export function pickFolder(): Promise<File[]> {
  input = document.createElement('input');
  input.type = 'file';
  input.webkitdirectory = true;
  return new Promise(resolve => {
    input.onchange = () => resolve([...(input.files ?? [])]);
    input.click();
  });
}
