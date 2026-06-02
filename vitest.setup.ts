import { vi } from "vitest";
import { fakeBrowser } from "wxt/testing";

vi.stubGlobal("browser", fakeBrowser);
