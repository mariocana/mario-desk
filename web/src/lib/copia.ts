// Il desk si apre anche in http da un altro dispositivo, dove navigator.clipboard non c'è: ripiego su execCommand.
// Il testo lo mette l'evento copy, non la textarea (che cambierebbe i fine riga CRLF): la textarea serve solo
// ad avere una selezione.
export async function copiaTesto(testo: string) {
  try {
    await navigator.clipboard.writeText(testo);
    return true;
  } catch { /* clipboard assente o negata */ }
  const fuoco = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = testo;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  let scritto = false;
  const scrivi = (e: ClipboardEvent) => {
    if (!e.clipboardData) return;
    e.clipboardData.setData("text/plain", testo);
    e.preventDefault();
    scritto = true;
  };
  document.body.appendChild(area);
  document.addEventListener("copy", scrivi);
  try {
    area.select();
    return document.execCommand("copy") && scritto;
  } catch {
    return false;
  } finally {
    document.removeEventListener("copy", scrivi);
    area.remove();
    fuoco?.focus({ preventScroll: true });
  }
}
