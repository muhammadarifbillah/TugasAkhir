"use client";

import { HeroWall } from "../gallery/hero-wall";
import { useGallery } from "../gallery/gallery-provider";
import { HeroBackdrop } from "./hero-backdrop";
import { HeroFloor } from "./hero-floor";
import { HeroGrass } from "./hero-grass";
import "./hero.css";

interface HeroSectionProps {
  headline: string;
  sub: string;
}

/** Landing hero after herosection.jpeg: black room in both themes, moon sky, title and sub (no button), running card row, water floor, grass. */
export function HeroSection({ headline, sub }: HeroSectionProps) {
  const { copy, labels } = useGallery();
  return (
    <section
      id="mulai-hero"
      className="relative isolate overflow-hidden bg-[#000] pb-12 text-[#fff] [color-scheme:dark] lg:flex lg:h-[calc(100svh-3.5rem)] lg:min-h-[640px] lg:flex-col lg:pb-0"
    >
      <HeroBackdrop className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[clamp(13rem,36vw,32.5rem)] w-full" />
      {/* Desktop: the title starts below the small moon (its bottom is ~100px down) and ends by 30 % of the hero. */}
      <div className="relative mx-auto max-w-4xl px-4 pt-[clamp(4.5rem,9vw,8.5rem)] text-center lg:pt-[clamp(3.5rem,7.8vw,9.5rem)]">
        <h1 className="font-wide text-balance text-2xl text-[#fff] md:text-3xl lg:text-4xl">{headline}</h1>
        <p className="mx-auto mt-2 max-w-[60ch] text-sm leading-relaxed text-[#fff]/70 md:text-base">{sub}</p>
      </div>
      {/* Desktop: the card row (caption, wide cards, reflections) is centred at 55 % of the hero (hero.test.ts models it). */}
      <div className="relative z-[1] mt-8 lg:absolute lg:inset-x-0 lg:top-[55%] lg:mt-0 lg:-translate-y-1/2">
        <HeroWall />
      </div>
      {/* The floor stays behind the wall (z-0 < z-[1]): its pool and orbs light the water, never a panel. */}
      <HeroFloor className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[48%] w-full" />
      <HeroGrass className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-10 w-full lg:h-[72px]" />
      <div className="relative z-[4] mt-2 text-center lg:absolute lg:inset-x-0 lg:bottom-[clamp(1.25rem,4svh,2.5rem)] lg:mt-0">
        <p className="text-sm text-[#fff]/60">{copy.hint}</p>
        <p className="mt-1 text-xs text-[#fff]/60">{labels.galleryLabel}</p>
      </div>
    </section>
  );
}
