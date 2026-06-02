import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "Keep Me Up",
    description: "Block distracting sites once productivity rules trip.",
    permissions: ["tabs", "storage", "alarms"],
    host_permissions: ["<all_urls>"],
    action: {
      default_title: "Keep Me Up",
      default_icon: {
        "16": "icon/16.png",
        "32": "icon/32.png",
      },
    },
  },
});
