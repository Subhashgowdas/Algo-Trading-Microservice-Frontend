import { Button } from '@algotrade/ui/button';
import { cn } from '@algotrade/ui/cn';
import { ArrowRight } from 'lucide-react';
import type { Metadata, Viewport } from 'next';
import Link from 'next/link';

import { brandFonts } from '@/features/brand/fonts';
import { HeroPreview } from '@/features/marketing/hero-preview';
import {
  AboutSection,
  Announcement,
  BrokerStrip,
  ComplianceSection,
  FaqSection,
  LifecycleSection,
  RiskSection,
  RoadmapSection,
  SecuritySection,
  SolutionsSection,
  StartSection,
  WhySection,
} from '@/features/marketing/home-sections';
import { availabilitySummary, listSentence } from '@/features/marketing/modules';
import { PlatformGrid } from '@/features/marketing/platform-grid';
import { SiteFooter } from '@/features/marketing/site-footer';
import { SiteHeader } from '@/features/marketing/site-header';
import { Band, SectionHeading } from '@/features/marketing/ui';
import { getSession } from '@/server/session/current';

export const metadata: Metadata = {
  title: { absolute: 'AlgoTrade · Trade like a desk, not like a hunch' },
  description:
    'A plan, risk control and execution in one trading platform for NSE and BSE, through your own broker account. Start free in paper mode.',
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfd' },
    { media: '(prefers-color-scheme: dark)', color: '#07090e' },
  ],
};

const pillButton = 'h-12 rounded-full px-[22px] text-[15.5px] font-semibold';

export default async function HomePage() {
  const signedIn = (await getSession()) !== null;
  const { soon } = availabilitySummary();
  const comingSoon = soon.slice(0, 3);

  return (
    <div className={cn('marketing flex min-h-dvh flex-col overflow-x-clip', brandFonts)}>
      <Announcement />
      <SiteHeader signedIn={signedIn} />
      <main className="flex-1">
        <header className="relative overflow-hidden px-[max(5vw,16px)] pt-[clamp(56px,8vw,104px)] text-center">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_20%,#000_30%,transparent_75%)] bg-[size:56px_56px] opacity-70"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute top-[48%] left-1/2 h-[520px] w-[min(1100px,120vw)] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--accent)_38%,transparent),transparent_65%)] blur-[20px]"
          />
          <div className="relative z-[1] mx-auto max-w-[1240px]">
            {comingSoon.length ? (
              <a
                href="#roadmap"
                className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-border bg-surface py-1.5 pr-3.5 pl-1.5 text-sm text-fg-muted no-underline"
              >
                <b className="rounded-full bg-accent px-2.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap text-accent-fg">
                  Coming soon
                </b>
                <span className="first-letter:uppercase">{listSentence(comingSoon)}</span>
              </a>
            ) : null}
            <h1 className="mx-auto max-w-[14ch] text-[clamp(2.75rem,7.4vw,6rem)] leading-[0.98] font-semibold tracking-[-0.05em]">
              Trade like a desk. <span className="text-accent">Not like a hunch.</span>
            </h1>
            <p className="mx-auto mt-6 mb-8 max-w-[58ch] text-[clamp(17px,1.7vw,21px)] leading-[1.55] text-fg-muted">
              AlgoTrade puts a plan, risk control and execution in one platform, so every trade is
              sized and checked before it reaches your broker. Research and strategy tools are on
              the way.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild className={cn(pillButton, 'bg-accent text-accent-fg')}>
                <Link href={signedIn ? '/app/trading' : '/signup'}>
                  {signedIn ? 'Open terminal' : 'Start free in paper mode'}
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="secondary" className={cn(pillButton, 'bg-surface')}>
                <a href="#platform">Explore the platform</a>
              </Button>
            </div>
            <ul className="mt-6.5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-fg-subtle">
              {[
                'Funds stay with your broker',
                'Every order risk-checked',
                'Paper mode before real money',
              ].map((item) => (
                <li key={item}>
                  <span aria-hidden className="mr-1.5 font-bold text-accent">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <HeroPreview />
          </div>
        </header>

        <BrokerStrip />
        <WhySection />

        <Band id="platform" alt>
          <SectionHeading
            kicker="The platform"
            title="Every tool a trading desk uses, in one place."
            sub="One risk engine across every module. Each card says whether you can use it today."
          />
          <PlatformGrid />
        </Band>

        <LifecycleSection />
        <RiskSection />
        <SolutionsSection signedIn={signedIn} />
        <ComplianceSection />
        <RoadmapSection />
        <SecuritySection />
        <AboutSection />
        <FaqSection />
        <StartSection signedIn={signedIn} />
      </main>
      <SiteFooter />
    </div>
  );
}
