import { limit, encode, clock, dateKey, type Backup } from "./domain";
import { snapshot, write } from "./db";
export async function read(file: Blob) {
  if (file.size > limit) throw Error("restoreInvalid");
  const bytes = await file.arrayBuffer();
  const worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  return new Promise<Backup>((resolve, reject) => {
    worker.onmessage = (e) => {
      worker.terminate();
      if (e.data) resolve(e.data);
      else reject(Error("restoreInvalid"));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(Error("restoreInvalid"));
    };
    worker.postMessage(bytes, [bytes]);
  });
}
export async function handoff(
  csv = false,
  upload?: (file: File) => Promise<void>,
) {
  const { backup, revision } = await snapshot();
  const now = new Date(),
    blob = encode(backup, csv);
  const file = new File(
    [blob],
    "spending-app-" +
      dateKey(now) +
      "-" +
      clock(now).replace(":", "") +
      (csv ? ".csv" : ".json"),
    { type: blob.type },
  );
  if (upload) await upload(file);
  else if (
    navigator.canShare?.({ files: [file] }) &&
    navigator.userActivation?.isActive !== false
  )
    await navigator.share({ files: [file] });
  else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  if (!csv)
    await write(async (m) => {
      m[upload ? "drive" : "file"] = Date.now();
      m.backed = revision;
    }, false);
}
