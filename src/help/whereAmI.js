// The technical lines added to a remark about the site, so that whoever reads it can find the same thing again: the page, the title of
// the case, the screen, the browser, the language and the version of the site. No name, no address, no id of an account.
import { getLanguage } from "../i18n/i18n.js";
import { currentCase, currentView, pageName } from "./context.js";

// «Chrome 140 · Android», from the long string of the browser
export function browserName(userAgent) {
  const ua = String(userAgent ?? "");
  const found =
    /(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome)\/(\d+)/.exec(ua.replace(/Chrome\/\d+(?=.*(Edg|OPR|SamsungBrowser)\/)/, "")) ??
    (/Safari/.test(ua) ? ["", "Safari", /Version\/(\d+)/.exec(ua)?.[1] ?? ""] : null);
  const names = { Edg: "Edge", OPR: "Opera", SamsungBrowser: "Samsung Internet", FxiOS: "Firefox", CriOS: "Chrome" };
  const system = /iPhone|iPad/.test(ua)
    ? "iOS"
    : (["Android", "Windows", "Mac OS X", "CrOS", "Linux"].find((name) => ua.includes(name)) ?? "");
  return [found ? `${names[found[1]] ?? found[1]} ${found[2]}`.trim() : "", system.replace("Mac OS X", "macOS")]
    .filter(Boolean)
    .join(" · ");
}

let version = null;
async function siteVersion() {
  try {
    version ??= /VERSION = "([0-9a-f]+)"/.exec(await (await fetch("sw.js")).text())?.[1] ?? "";
  } catch {
    return ""; // offline
  }
  return version;
}

export async function whereAmI() {
  const { innerWidth, innerHeight, devicePixelRatio = 1 } = window;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return {
    page: `${pageName()} / ${currentView()}`,
    title: currentCase()?.title ?? "",
    screen: `${innerWidth}×${innerHeight} @${Math.round(devicePixelRatio * 100) / 100}${touch ? " touch" : ""}`,
    browser: browserName(navigator.userAgent),
    language: getLanguage(),
    version: await siteVersion(),
  };
}

export const whereLine = (where) =>
  [where?.page, where?.title && `«${where.title}»`, where?.screen, where?.browser, where?.language, where?.version && `v. ${where.version}`]
    .filter(Boolean)
    .join(" · ");
