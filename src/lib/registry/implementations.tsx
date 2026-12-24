"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";

function Loading() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-white/70" />
    </div>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Impl = ComponentType<any>;

/**
 * The trusted implementation registry. Only components listed here can be
 * rendered as code-backed components inside the main application. Each is
 * code-split and loaded on demand.
 */
export const IMPLEMENTATIONS: Record<string, Impl> = {
  BlurText: dynamic(() => import("@/showcase/BlurText"), { ssr: false, loading: Loading }),
  GradientText: dynamic(() => import("@/showcase/GradientText"), { ssr: false, loading: Loading }),
  Typewriter: dynamic(() => import("@/showcase/Typewriter"), { ssr: false, loading: Loading }),
  SplitText: dynamic(() => import("@/showcase/SplitText"), { ssr: false, loading: Loading }),
  ScrambleText: dynamic(() => import("@/showcase/ScrambleText"), { ssr: false, loading: Loading }),
  Aurora: dynamic(() => import("@/showcase/Aurora"), { ssr: false, loading: Loading }),
  Particles: dynamic(() => import("@/showcase/Particles"), { ssr: false, loading: Loading }),
  Beams: dynamic(() => import("@/showcase/Beams"), { ssr: false, loading: Loading }),
  MeshGradient: dynamic(() => import("@/showcase/MeshGradient"), { ssr: false, loading: Loading }),
  Starfield: dynamic(() => import("@/showcase/Starfield"), { ssr: false, loading: Loading }),
  SpotlightCard: dynamic(() => import("@/showcase/SpotlightCard"), { ssr: false, loading: Loading }),
  TiltedCard: dynamic(() => import("@/showcase/TiltedCard"), { ssr: false, loading: Loading }),
  HoloCard: dynamic(() => import("@/showcase/HoloCard"), { ssr: false, loading: Loading }),
  Dock: dynamic(() => import("@/showcase/Dock"), { ssr: false, loading: Loading }),
  AnimatedTabs: dynamic(() => import("@/showcase/AnimatedTabs"), { ssr: false, loading: Loading }),
  MagneticButton: dynamic(() => import("@/showcase/MagneticButton"), { ssr: false, loading: Loading }),
  ShimmerButton: dynamic(() => import("@/showcase/ShimmerButton"), { ssr: false, loading: Loading }),
  OrbitLoader: dynamic(() => import("@/showcase/OrbitLoader"), { ssr: false, loading: Loading }),
  ToggleSwitch: dynamic(() => import("@/showcase/ToggleSwitch"), { ssr: false, loading: Loading }),
  SearchBar: dynamic(() => import("@/showcase/SearchBar"), { ssr: false, loading: Loading }),
  Carousel3D: dynamic(() => import("@/showcase/Carousel3D"), { ssr: false, loading: Loading }),
  GlassCarousel: dynamic(() => import("@/showcase/GlassCarousel"), { ssr: false, loading: Loading }),
  WardrobeRail: dynamic(() => import("@/showcase/WardrobeRail"), { ssr: false, loading: Loading }),
  ZeroGravity: dynamic(() => import("@/showcase/ZeroGravity"), { ssr: false, loading: Loading }),
  KoiPond: dynamic(() => import("@/showcase/KoiPond"), { ssr: false, loading: Loading }),
  CheeringCrowd: dynamic(() => import("@/showcase/CheeringCrowd"), { ssr: false, loading: Loading }),
  InteractiveOrb: dynamic(() => import("@/showcase/InteractiveOrb"), { ssr: false, loading: Loading }),
};

/** Components that fill their container (backgrounds, canvases). */
export const FILL_COMPONENTS = new Set(["Aurora", "Particles", "Beams", "MeshGradient", "Starfield", "InteractiveOrb", "Carousel3D", "GlassCarousel", "WardrobeRail", "ZeroGravity", "KoiPond", "CheeringCrowd"]);
/** Heavy components rendered as static posters in grid thumbnails until hovered. */
export const HEAVY_COMPONENTS = new Set(["InteractiveOrb"]);
