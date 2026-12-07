'use client';

import Image from 'next/image';
import { useLanguage } from '@/contexts/LanguageContext';

/** Herramientas principales y sus skills; los textos viven en messages (skills.<key>.items.N). */
const SKILLS = [
  { key: 'figma', name: 'Figma', logo: '/images/figma.png' },
  { key: 'claude', name: 'Claude', logo: '/images/claude.svg' },
] as const;

const ITEMS = ['1', '2', '3', '4', '5', '6'] as const;

/** Skills con Figma y Claude, debajo de la fila de herramientas. */
export function SkillsPanel() {
  const { t } = useLanguage();
  return (
    <div className="surface-2 rim-light relative rounded-[24px] p-[clamp(20px,3vw,36px)] max-md:p-[var(--space-2)]">
      <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
        {t('skills.title')}
      </h3>
      <p className="mt-[var(--space-1)] max-w-[62ch] text-[15px] leading-[1.6] text-pretty text-[var(--text-body)]">
        {t('skills.lede')}
      </p>

      {/* Subgrid: los encabezados comparten fila, así las listas arrancan a la misma altura. */}
      <div className="mt-[var(--space-3)] grid grid-cols-1 gap-[var(--space-2)] md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-y-0">
        {SKILLS.map((skill) => (
          <article
            key={skill.key}
            className="rounded-[20px] bg-white/[0.03] p-[clamp(18px,2.4vw,28px)] max-md:px-[14px] max-md:py-[var(--space-2)] ring-1 ring-white/[0.06] md:row-span-2 md:grid md:grid-rows-subgrid"
          >
            <header className="flex items-center gap-[14px]">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.04] shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_8px_20px_-10px_rgb(0_0_0/0.8)] ring-1 ring-white/[0.06]">
                <Image src={skill.logo} alt="" width={28} height={28} className="size-7 object-contain" />
              </span>
              <div className="min-w-0">
                <h4 className="text-lg leading-tight font-semibold text-[var(--text-strong)]">{skill.name}</h4>
                <p className="mt-[2px] text-sm leading-snug text-[var(--text-muted)]">
                  {t(`skills.${skill.key}.role`)}
                </p>
              </div>
            </header>

            <ul className="mt-[var(--space-3)] space-y-[10px] max-md:mt-[var(--space-2)] max-md:space-y-[8px]">
              {ITEMS.map((n) => (
                <li
                  key={n}
                  className="relative pl-[18px] text-[15px] leading-[1.5] text-pretty text-[var(--text-body)] before:absolute before:top-[0.6em] before:left-0 before:size-[6px] before:rounded-full before:bg-white/35 max-md:pl-[14px] max-md:text-[14px]"
                >
                  {t(`skills.${skill.key}.items.${n}`)}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
