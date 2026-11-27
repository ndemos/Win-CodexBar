import { describe, expect, it } from "vitest";
import { loadStyles, loadStylesheet, ruleBlock } from "../test/styles";

// jsdom never applies CSS, so these pin the card anatomy rules (spec 3.1-3.8, 5)
// in the stylesheet text.
const tray = loadStylesheet("surfaces/tray-card.css");
const modern = loadStylesheet("surfaces/tray-card-modern.css");
const settings = loadStylesheet("surfaces/settings/settings-layout.css");
const base = loadStyles();
const main = loadStylesheet("main.tsx");

describe("tray card stylesheet", () => {
  it("loads after every other stylesheet so it wins the tray cascade", () => {
    const imports = [...main.matchAll(/^import "(.+\.css)";$/gm)].map((match) => match[1]);
    expect(imports[imports.length - 1]).toBe("./surfaces/tray-card.css");
  });

  it("scopes every rule to the tray surface", () => {
    const withoutComments = tray.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...withoutComments.matchAll(/(^|})\s*([^{}@]+)\{/g)].map((m) =>
      m[2].trim(),
    );
    expect(selectors.length).toBeGreaterThan(20);
    for (const group of selectors) {
      for (const selector of group.split(",")) {
        expect(selector.trim(), group).toMatch(/^\.menu-surface--tray\b/);
      }
    }
  });

  it("styles the header as name and email, then subtitle and plain plan text", () => {
    expect(ruleBlock(tray, ".menu-surface--tray .card-header__name")).toContain(
      "font: var(--mac-text-headline)",
    );
    const email = ruleBlock(tray, ".menu-surface--tray .card-header__email");
    expect(email).toContain("var(--mac-text-subheadline)");
    expect(email).toContain("color: var(--mac-text-2)");
    const plan = ruleBlock(tray, ".menu-surface--tray .card-header__plan");
    expect(plan).toContain("var(--mac-text-footnote)");
    expect(plan).not.toMatch(/border|background/);
    const error = ruleBlock(tray, ".menu-surface--tray .card-header__error");
    expect(error).toContain("color: var(--mac-error)");
    expect(error).toContain("-webkit-line-clamp: 4");
  });

  it("presses the copy button with a .18 fill and a .94 scale over 120ms", () => {
    const active = ruleBlock(tray, ".menu-surface--tray .menu-card__copy-btn:active");
    expect(active).toContain("scale(0.94)");
    expect(active).toContain("0.18");
    expect(ruleBlock(tray, ".menu-surface--tray .menu-card__copy-btn")).toContain("120ms");
  });

  it("puts 6px over and 16px under the header divider and uses the separator tone between blocks", () => {
    const divider = ruleBlock(tray, ".menu-surface--tray .menu-card__divider");
    expect(divider).toContain("background: var(--mac-divider)");
    expect(divider).toContain("margin: var(--mac-gap-header) 0 var(--mac-after-divider)");
    expect(ruleBlock(tray, ".menu-surface--tray .menu-card__separator")).toContain(
      "background: var(--mac-separator)",
    );
  });

  it("lays out key-value rows as caption label left and medium value right", () => {
    expect(ruleBlock(tray, ".menu-surface--tray .card-kv__title")).toContain(
      "text-transform: uppercase",
    );
    expect(ruleBlock(tray, ".menu-surface--tray .card-kv__row")).toContain(
      "justify-content: space-between",
    );
    expect(ruleBlock(tray, ".menu-surface--tray .card-kv__value")).toContain("font-weight: 500");
  });

  it("draws the inline dashboard as a two-column KPI grid over a 58px chart", () => {
    expect(ruleBlock(tray, ".menu-surface--tray .card-dash__kpis")).toContain(
      "grid-template-columns: minmax(118px, 1fr) minmax(100px, 1fr)",
    );
    expect(ruleBlock(tray, ".menu-surface--tray .card-dash__chart")).toContain(
      "height: var(--mac-chart-h)",
    );
    const bar = ruleBlock(tray, ".menu-surface--tray .card-dash__bar");
    expect(bar).toContain("background: var(--provider-accent)");
    expect(bar).toContain("var(--mac-chart-bar-r)");
  });

  it("never animates progress widths", () => {
    expect(tray).not.toMatch(/transition:[^;]*width/);
    expect(ruleBlock(tray, ".menu-surface--tray .card-extra__fill")).toContain(
      "background: var(--provider-accent)",
    );
  });

  it("restyles the switcher: accent selection, instant black .095 hover, 2px quota line", () => {
    const item = ruleBlock(tray, ".menu-surface--tray .provider-grid__item");
    expect(item).toContain("border-radius: 6px");
    expect(item).toContain("transition: none");
    expect(ruleBlock(tray, ".menu-surface--tray .provider-grid__item:hover")).toContain(
      "rgba(0, 0, 0, 0.095)",
    );
    const active = ruleBlock(tray, ".menu-surface--tray .provider-grid__item--active");
    expect(active).toContain("background: var(--mac-selection-bg)");
    expect(active).toContain("box-shadow: none");
    expect(ruleBlock(tray, ".menu-surface--tray .provider-grid__weekly-track")).toContain(
      "height: 2px",
    );
  });

  it("restyles the Overview spend summary as headline, 17px total and captions", () => {
    expect(ruleBlock(tray, ".menu-surface--tray .overview-spend")).toContain("padding: 10px 20px");
    const total = ruleBlock(tray, ".menu-surface--tray .overview-spend__total");
    expect(total).toContain("font-size: 17px");
    expect(total).toContain("font-weight: 700");
    expect(total).toContain("tabular-nums");
  });
});

describe("per-surface tint token", () => {
  it("is white on dark surfaces and black on light ones", () => {
    expect(base).toMatch(/:root\s*\{[^}]*--surface-tint-rgb: 255, 255, 255;/);
    expect(base).toMatch(/\[data-theme="light"\]\s*\{[^}]*--surface-tint-rgb: 0, 0, 0;/);
    expect(base).toMatch(/\.menu-surface--tray\s*\{[^}]*--surface-tint-rgb: 0, 0, 0;/);
  });

  it("replaces the tray-only dark-tint overrides", () => {
    for (const selector of [
      ".menu-surface--tray .menu-card__copy-btn:hover",
      ".menu-surface--tray .update-banner__action:hover",
      ".menu-surface--tray .credential-btn",
      ".menu-surface--tray .provider-grid__item--more .provider-grid__icon-overview",
    ]) {
      expect(base).not.toContain(`${selector} {`);
    }
    expect(ruleBlock(base, ".menu-card__copy-btn:hover")).toContain("var(--surface-tint-rgb)");
    expect(ruleBlock(base, ".update-banner__action:hover")).toContain("var(--surface-tint-rgb)");
    expect(ruleBlock(base, ".credential-btn:hover:not(:disabled)")).toContain(
      "var(--surface-tint-rgb)",
    );
  });
});

describe("menu card hover highlight opt-out", () => {
  const offRow =
    ".menu-surface--hover-highlight-off .menu-surface__footer-row--refresh:hover:not(:disabled):not(:focus-visible)";

  it("drops the pointer highlight from the Refresh row", () => {
    expect(ruleBlock(base, offRow)).toContain("color: var(--mac-text)");
    expect(ruleBlock(base, `${offRow}::before`)).toContain("background: transparent");
    expect(ruleBlock(base, `${offRow} .menu-surface__footer-shortcut`)).toContain(
      "color: var(--mac-text-3)",
    );
  });

  it("keeps keyboard selection and the native-style rows highlighted", () => {
    expect(base).not.toMatch(/hover-highlight-off[^{]*focus-visible\s*[,{]/);
    expect(base).not.toMatch(/hover-highlight-off \.menu-surface__footer-row[:\s{]/);
    expect(ruleBlock(base, ".menu-surface__footer-row:focus-visible::before")).toContain(
      "background: var(--mac-selection-bg)",
    );
  });
});

describe("Settings usage details", () => {
  it("colors the pace bars from the pace tokens and keeps budget values off pills", () => {
    expect(
      ruleBlock(settings, '.provider-usage-details__pace-fill[data-pace="burning"]'),
    ).toContain("var(--pace-burning-fg)");
    expect(ruleBlock(settings, ".provider-usage-details__pace-fill--expected")).toContain(
      "var(--pace-track-expected-fg)",
    );
    expect(ruleBlock(settings, ".provider-usage-details__budget-value")).toContain(
      "border-radius: 4px",
    );
  });
});

const MODERN = ".menu-surface--tray.menu-surface--modern";

describe("modern tray stylesheet", () => {
  it("loads before the classic tray stylesheet in both entry points", () => {
    for (const entry of ["main.tsx", "proof/main.tsx"]) {
      const imports = [...loadStylesheet(entry).matchAll(/^import "(.+\.css)";$/gm)].map(
        (match) => match[1].replace(/^\.\.?\//, ""),
      );
      expect(imports.indexOf("surfaces/tray-card-modern.css"), entry).toBeGreaterThan(-1);
      expect(imports.indexOf("surfaces/tray-card-modern.css"), entry).toBe(
        imports.indexOf("surfaces/tray-card.css") - 1,
      );
    }
  });

  it("scopes every rule to the modern look so the classic one is untouched", () => {
    const withoutComments = modern.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...withoutComments.matchAll(/(^|})\s*([^{}@]+)\{/g)].map((m) => m[2].trim());
    expect(selectors.length).toBeGreaterThan(20);
    for (const group of selectors) {
      for (const selector of group.split(",")) {
        expect(selector.trim(), group).toMatch(/^\.menu-surface--tray\.menu-surface--modern\b/);
      }
    }
  });

  it("sets the surface on a tinted fill with no frame and the larger type scale", () => {
    const surface = ruleBlock(modern, MODERN);
    expect(surface).toContain("background: var(--mac-panel-fill)");
    expect(surface).toContain("border: 0");
    expect(surface).toContain("--mac-pad-x: 16px");
    expect(surface).toContain("--mac-text-body-medium: 600 14px/18px");
  });

  it("restyles the switcher: rounder pill and a tinted hover that spares the active tab", () => {
    const item = ruleBlock(modern, `${MODERN} .provider-grid__item`);
    expect(item).toContain("border-radius: 8px");
    expect(item).toContain("transition: none");
    expect(
      ruleBlock(modern, `${MODERN} .provider-grid__item:not(.provider-grid__item--active):hover`),
    ).toContain("rgba(40, 40, 110, 0.1)");
    expect(modern).not.toContain(`${MODERN} .provider-grid__item:hover`);
  });

  it("draws labelled tabs with a 3px quota underline", () => {
    const tab = ruleBlock(modern, `${MODERN} .provider-grid--tabs .provider-grid__item`);
    expect(tab).toContain("flex: 1 1 0");
    expect(tab).toContain("width: auto");
    expect(ruleBlock(modern, `${MODERN} .provider-grid--tabs .provider-grid__label`)).toContain(
      "display: block",
    );
    const track = ruleBlock(modern, `${MODERN} .provider-grid--tabs .provider-grid__weekly-track`);
    expect(track).toContain("height: 3px");
    expect(track).toContain("width: auto");
  });

  it("gives the All tab room for a localized label and lets it spill instead of clipping", () => {
    const first = `${MODERN} .provider-grid--tabs[data-tab-layout="row"] .provider-grid__item:first-child`;
    expect(ruleBlock(modern, first)).toContain("flex: 0 0 38px");
    expect(ruleBlock(modern, `${first} .provider-grid__label`)).toContain("overflow: visible");
  });

  it("sizes the modern quota bar at 8px so the shared 6px rule does not clip it", () => {
    expect(ruleBlock(modern, `${MODERN} .menu-metric__progress`)).toContain("height: 8px");
    expect(tray).not.toMatch(/\.menu-metric__progress\s*\{/);
  });

  it("puts the percent left and the reset right on the line under the bar", () => {
    expect(ruleBlock(modern, `${MODERN} .menu-metric__head`)).toContain("flex-wrap: nowrap");
    expect(ruleBlock(modern, `${MODERN} .menu-metric__head .menu-metric__reset`)).toContain(
      "margin-left: auto",
    );
  });

  it("styles the Cost section as a toggle row with a rotating chevron", () => {
    expect(ruleBlock(modern, `${MODERN} .card-dash__toggle`)).toContain(
      "justify-content: space-between",
    );
    expect(
      ruleBlock(
        modern,
        `${MODERN} .card-dash__toggle[aria-expanded="true"] .card-dash__chevron`,
      ),
    ).toContain("rotate(90deg)");
    expect(ruleBlock(modern, `${MODERN} .card-dash__body[hidden]`)).toContain("display: none");
  });

  it("hides the shortcut hints in the text-only menu", () => {
    expect(ruleBlock(modern, `${MODERN} .menu-surface__footer-shortcut`)).toContain(
      "display: none",
    );
  });

  it("keeps the Overview spend summary padded to the 16px card edge", () => {
    expect(ruleBlock(modern, `${MODERN} .overview-spend`)).toContain("padding: 10px 16px");
  });
});

/** Every innermost `selector { body }` of a stylesheet, comments removed. */
function rules(css: string): { selector: string; body: string }[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...withoutComments.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim(),
    body: m[2],
  }));
}

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

describe("classic header", () => {
  it("gives Classic a scoped copy of each of Modern's labelled-tab rules", () => {
    const tabRules = rules(modern).filter(
      (rule) => rule.selector.includes(".provider-grid--tabs") && !/menu-surface--(dark|tinted)/.test(rule.selector),
    );
    expect(tabRules.length).toBeGreaterThanOrEqual(12);
    for (const rule of tabRules) {
      const classic = rule.selector
        .split(MODERN)
        .join(".menu-surface--tray.menu-surface--classic");
      expect(squash(ruleBlock(tray, classic)), classic).toBe(squash(rule.body));
    }
  });
});

describe("tray panel themes", () => {
  const menuPopover = loadStylesheet("styles/menu-popover.css");
  const trayPanel = loadStylesheet("styles/tray-panel.css");
  const CLASSIC_DARK = ".menu-surface--tray.menu-surface--dark";
  const CLASSIC_TINTED = ".menu-surface--tray.menu-surface--tinted";
  const MODERN_DARK = `${MODERN}.menu-surface--dark`;
  const MODERN_TINTED = `${MODERN}.menu-surface--tinted`;
  // The Windows accent, set inline on the surface (accentSelectionStyle); the
  // block's value is only the fallback, the same in every theme.
  const SAME_IN_EVERY_THEME = ["--mac-selection-bg", "--mac-selection-text"];
  // Set by the light block but read by no rule (checked below).
  const UNREAD = ["--mac-marker", "--mac-accent", "--mac-metric-card-bg", "--chart-cost-fg"];

  /** Custom properties a block sets to a colour, and `color-scheme`. */
  function colours(block: string): string[] {
    return [...block.matchAll(/(--[\w-]+|color-scheme)\s*:\s*([^;]+);/g)]
      .filter(
        ([, name, value]) =>
          /#[0-9a-f]{3,8}\b|rgba?\(/i.test(value) ||
          name === "--surface-tint-rgb" ||
          name === "color-scheme",
      )
      .map(([, name]) => name);
  }

  it("gives every colour of each look's light block a dark and a tinted value", () => {
    for (const [light, dark, tinted] of [
      [ruleBlock(menuPopover, ".menu-surface--tray"), ruleBlock(tray, CLASSIC_DARK), ruleBlock(tray, CLASSIC_TINTED)],
      [ruleBlock(modern, MODERN), ruleBlock(modern, MODERN_DARK), ruleBlock(modern, MODERN_TINTED)],
    ]) {
      const needed = colours(light).filter(
        (name) => !SAME_IN_EVERY_THEME.includes(name) && !UNREAD.includes(name),
      );
      expect(needed.length).toBeGreaterThan(5);
      for (const name of needed) {
        expect(colours(dark), `dark ${name}`).toContain(name);
        expect(colours(tinted), `tinted ${name}`).toContain(name);
      }
    }
    expect(ruleBlock(tray, CLASSIC_DARK)).toContain("color-scheme: dark");
    expect(ruleBlock(tray, CLASSIC_TINTED)).toContain("color-scheme: dark");
  });

  it("leaves the exempted light colours unread", () => {
    const everything = [base, tray, modern, settings, loadStylesheet("surfaces/menu-surface-layout.css")].join("\n");
    for (const name of UNREAD) {
      expect(everything, name).not.toContain(`var(${name}`);
    }
  });

  it("gives each fixed light colour of the panel a dark and a tinted rule", () => {
    const fixed: [css: string, light: string, property: string, dark: [string, string], tinted: [string, string]][] = [
      // The switcher's icons, black by filter in light: both looks.
      [menuPopover, ".menu-surface--tray .provider-grid__item .provider-icon", "filter",
        [tray, `${CLASSIC_DARK} .provider-grid__item .provider-icon`],
        [tray, `${CLASSIC_TINTED} .provider-grid__item .provider-icon`]],
      [tray, ".menu-surface--tray .provider-grid__item:hover", "background",
        [tray, `${CLASSIC_DARK} .provider-grid__item:not(.provider-grid__item--active):hover`],
        [tray, `${CLASSIC_TINTED} .provider-grid__item:not(.provider-grid__item--active):hover`]],
      [tray, ".menu-surface--tray.menu-surface--classic .provider-grid--tabs .provider-grid__weekly-track", "background",
        [tray, ".menu-surface--tray.menu-surface--classic.menu-surface--dark .provider-grid--tabs .provider-grid__weekly-track"],
        [tray, ".menu-surface--tray.menu-surface--classic.menu-surface--tinted .provider-grid--tabs .provider-grid__weekly-track"]],
      [modern, MODERN, "box-shadow", [modern, MODERN_DARK], [modern, MODERN_TINTED]],
      [modern, `${MODERN} .provider-grid__item:not(.provider-grid__item--active):hover`, "background",
        [modern, `${MODERN_DARK} .provider-grid__item:not(.provider-grid__item--active):hover`],
        [modern, `${MODERN_TINTED} .provider-grid__item:not(.provider-grid__item--active):hover`]],
      [modern, `${MODERN} .provider-grid--tabs .provider-grid__weekly-track`, "background",
        [modern, `${MODERN_DARK} .provider-grid--tabs .provider-grid__weekly-track`],
        [modern, `${MODERN_TINTED} .provider-grid--tabs .provider-grid__weekly-track`]],
      // The move strip, outside the surface: both looks.
      [trayPanel, ".tray-move-handle__grip", "background",
        [trayPanel, `.tray-panel-reveal:has(${CLASSIC_DARK}) .tray-move-handle__grip`],
        [trayPanel, `.tray-panel-reveal:has(${CLASSIC_TINTED}) .tray-move-handle__grip`]],
      [trayPanel, ".tray-move-handle:hover .tray-move-handle__grip", "background",
        [trayPanel, `.tray-panel-reveal:has(${CLASSIC_DARK}) .tray-move-handle:hover .tray-move-handle__grip`],
        [trayPanel, `.tray-panel-reveal:has(${CLASSIC_TINTED}) .tray-move-handle:hover .tray-move-handle__grip`]],
      // The page behind the panel, and the window's fill (flyout_window.rs).
      [trayPanel, ":root", "--mac-panel-bg",
        [trayPanel, `html:has(${CLASSIC_DARK})`],
        [trayPanel, `html:has(${CLASSIC_TINTED})`]],
    ];
    for (const [css, light, property, [darkCss, dark], [tintedCss, tinted]] of fixed) {
      expect(ruleBlock(css, light), light).toContain(`${property}:`);
      expect(ruleBlock(darkCss, dark), dark).toContain(`${property}:`);
      expect(ruleBlock(tintedCss, tinted), tinted).toContain(`${property}:`);
    }
  });

  it("hangs every dark and tinted rule on the panel's own elements, never on data-theme", () => {
    const own =
      /^(?:\.menu-surface--tray(?:\.menu-surface--(?:classic|modern))?\.menu-surface--(?:dark|tinted)\b|html:has\(\.menu-surface--tray\.menu-surface--(?:dark|tinted)\)|\.tray-panel-reveal:has\(\.menu-surface--tray\.menu-surface--(?:dark|tinted)\))/;
    const themed = [base, tray, modern]
      .flatMap(rules)
      .filter((rule) => /menu-surface--(dark|tinted)/.test(rule.selector));
    expect(themed.length).toBeGreaterThan(15);
    for (const rule of themed) {
      for (const selector of rule.selector.split(/,(?![^(]*\))/)) {
        expect(selector.trim(), rule.selector).toMatch(own);
        expect(selector, rule.selector).not.toContain("data-theme");
      }
    }
    // The Settings window's and the floating bar's own stylesheets name neither class.
    for (const css of [settings, loadStylesheet("floatbar/FloatBar.css")]) {
      expect(css).not.toMatch(/menu-surface--(dark|tinted)/);
    }
  });

  it("leaves the light look's blocks as they were: no theme class in them", () => {
    expect(ruleBlock(menuPopover, ".menu-surface--tray")).toContain("color-scheme: light");
    expect(ruleBlock(menuPopover, ".menu-surface--tray")).toContain("--mac-text: rgba(0, 0, 0, 0.85)");
    expect(ruleBlock(modern, MODERN)).toContain("--mac-text: rgba(22, 22, 46, 0.92)");
    expect(trayPanel).toMatch(/:root\s*\{\s*--mac-panel-bg: #dedee2;/);
  });
});
