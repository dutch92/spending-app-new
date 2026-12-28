import { decode } from "./domain";
self.onmessage = (e) => {
  try {
    self.postMessage(decode(e.data));
  } catch {
    self.postMessage(null);
  }
};
