import { limit } from "./domain";
import { read } from "./files";
export const client = import.meta.env.VITE_GOOGLE_CLIENT_ID;
type Google = {
  accounts: {
    oauth2: {
      initTokenClient: (options: object) => { requestAccessToken: () => void };
      revoke: (token: string, callback: () => void) => void;
    };
  };
};
declare global {
  interface Window {
    google?: Google;
  }
}
let token = "",
  expires = 0;
export async function login() {
  if (!navigator.onLine) throw Error("offline");
  if (!window.google)
    await new Promise<void>((ok, fail) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.onload = () => ok();
      script.onerror = () => fail(Error("driveErrorGeneric"));
      document.head.append(script);
    });
  await new Promise<void>((ok, fail) => {
    window
      .google!.accounts.oauth2.initTokenClient({
        client_id: client,
        scope: "https://www.googleapis.com/auth/drive.file",
        include_granted_scopes: false,
        error_callback: () => fail(Error("cancel")),
        callback: (r: { access_token: string; expires_in: number }) => {
          if (!r.access_token) return fail(Error("driveScope"));
          token = r.access_token;
          expires = Date.now() + r.expires_in * 1000;
          ok();
        },
      })
      .requestAccessToken();
  });
}
export function logout() {
  const old = token;
  token = "";
  expires = 0;
  if (old) window.google?.accounts.oauth2.revoke(old, () => {});
}
async function request(
  path: string,
  body?: BodyInit,
  method = body ? "POST" : "GET",
) {
  if (!navigator.onLine) throw Error("offline");
  if (!token || Date.now() >= expires) throw Error("driveSession");
  const r = await fetch("https://www.googleapis.com/" + path, {
    method,
    headers: { Authorization: "Bearer " + token },
    body,
    cache: "no-store",
  });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "driveSession"
        : r.status === 403
          ? "driveScope"
          : "driveErrorGeneric",
    );
  return r;
}
type Entry = {
  id: string;
  name: string;
  size?: string;
  appProperties?: { source?: string };
};
const api = "drive/v3/files";
async function list(q: string) {
  const rows: Entry[] = [];
  let page = "";
  do {
    const params = new URLSearchParams({
      q: q + " and trashed=false and 'me' in owners",
      orderBy: "createdTime desc",
      fields: "nextPageToken,files(id,name,size,appProperties)",
      pageSize: "100",
    });
    if (page) params.set("pageToken", page);
    const r = await (await request(api + "?" + params)).json();
    rows.push(...r.files);
    page = r.nextPageToken;
  } while (page);
  return rows;
}
const folderType = "application/vnd.google-apps.folder";
async function folder() {
  return (
    await list("mimeType='" + folderType + "' and name='Spending App'")
  )[0]?.id;
}
async function backups(id: string) {
  return (
    await list("'" + id + "' in parents and mimeType='application/json'")
  ).filter((f) => /^spending-app-\d{4}-\d{2}-\d{2}-\d{4}\.json$/.test(f.name));
}
export async function upload(file: File) {
  const id =
    (await folder()) ||
    (
      await (
        await request(
          api,
          new Blob(
            [JSON.stringify({ name: "Spending App", mimeType: folderType })],
            { type: "application/json" },
          ),
        )
      ).json()
    ).id;
  const body = new FormData();
  body.append(
    "metadata",
    new Blob(
      [
        JSON.stringify({
          name: file.name,
          parents: [id],
          appProperties: { source: "spending-web-v1" },
        }),
      ],
      { type: "application/json" },
    ),
  );
  body.append("file", file);
  const response = await (
    await request(
      "upload/" + api + "?uploadType=multipart&fields=id,size",
      body,
    )
  ).json();
  if (!response.id || Number(response.size) !== file.size)
    throw Error("backupFailed");
  if (import.meta.env.VITE_DRIVE_ROTATION_VERIFIED === "true") {
    const owned = (await backups(id)).filter(
      (f) => f.appProperties?.source === "spending-web-v1",
    );
    if (owned[0]?.id === response.id)
      for (const f of owned.slice(5))
        await request(api + "/" + f.id, undefined, "DELETE");
  }
}
export async function latest() {
  const id = await folder(),
    file = id && (await backups(id))[0];
  if (!file) throw Error("noBackupsFound");
  if (Number(file.size) > limit) throw Error("restoreInvalid");
  const r = await request(api + "/" + file.id + "?alt=media");
  if (Number(r.headers.get("content-length")) > limit)
    throw Error("restoreInvalid");
  const reader = r.body!.getReader(),
    parts: BlobPart[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw Error("restoreInvalid");
    }
    parts.push(value as BlobPart);
  }
  return read(new Blob(parts));
}
