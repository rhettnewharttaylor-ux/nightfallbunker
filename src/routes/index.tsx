import { createFileRoute } from "@tanstack/react-router";
import GameApp from "@/components/game/GameApp";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Hollowdeep — Voxel Bunker Survival" },
      { name: "description", content: "Mine, craft and build a sealed bunker in a 3D block world before the nightly zombie horde arrives." },
      { property: "og:title", content: "Hollowdeep — Voxel Bunker Survival" },
      { property: "og:description", content: "Dig by day, survive the horde by night in this 3D browser game." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GameApp,
});
