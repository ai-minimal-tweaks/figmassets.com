export const NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/components", label: "Components" },
  { href: "/create", label: "Create" },
  { href: "/docs", label: "Docs" },
];

export const OPEN_COMMAND_EVENT = "fa:open-command";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT));
