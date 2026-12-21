import React, { useDeferredValue, useState } from 'react';
import {
  MagnifyingGlass,
  Table,
  Warning,
  Lightning,
  BookOpen,
  Images,
  Eye,
  EyeSlash,
  CaretDown,
  CaretUp,
  Clock,
  Prohibit,
} from '@phosphor-icons/react';
import type { SlideItem, StudyData } from '../types';
import { CHAPTER_TINY_NAMES } from '../types';
import { ResponsiveTable } from './ResponsiveTable';
import { SlideLightbox } from './SlideLightbox';
import { cleanLeadingEmoji, renderRichText } from '../utils/richText';

type StudySubTab = 'prok_euk' | 'radar' | 'traps' | 'chapters' | 'slides';

interface StudyViewProps {
  study: StudyData;
  slides: SlideItem[];
}

const SUB_TABS: { id: StudySubTab; label: string; Icon: React.ComponentType<any> }[] = [
  { id: 'prok_euk', label: '原核 vs 真核 4 大表', Icon: Table },
  { id: 'radar', label: '47 高危 & 3 跨章表', Icon: Lightning },
  { id: 'traps', label: '陷阱反殺卡 (76)', Icon: Warning },
  { id: 'chapters', label: '各章粗體重點', Icon: BookOpen },
  { id: 'slides', label: '高頻 PPT 圖鑑 (138)', Icon: Images },
];

export const StudyView: React.FC<StudyViewProps> = ({ study, slides }) => {
  const [subTab, setSubTab] = useState<StudySubTab>('prok_euk');
  const [chapterFilter, setChapterFilter] = useState<number | 'all'>('all');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  // Trap quiz flip state
  const [hideAnswers, setHideAnswers] = useState(true);
  const [revealedTraps, setRevealedTraps] = useState<Record<string, boolean>>({});
  const [showSkipList, setShowSkipList] = useState(false);

  // Slide Lightbox
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const toggleTrap = (id: string) => {
    setRevealedTraps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const matchChapter = (chText: string | number): boolean => {
    if (chapterFilter === 'all') return true;
    if (typeof chText === 'number') return chText === chapterFilter;
    return chText.includes(`Ch.${chapterFilter}`) || chText.includes(`ch0${chapterFilter}`);
  };

  const matchQuery = (...fields: (string | undefined)[]): boolean => {
    if (!deferredQuery) return true;
    return fields.some((f) => (f ?? '').toLowerCase().includes(deferredQuery));
  };

  // Filtered datasets computed cleanly during render
  const filteredRadar = study.untestedRadar.filter(
    (item) => matchChapter(item.chapter) && matchQuery(item.chapter, item.ref, item.content, item.tag)
  );

  const filteredTraps = study.traps.filter(
    (t) =>
      matchChapter(`${t.chapterLabel} ${t.ref}`) &&
      matchQuery(t.chapterLabel, t.falseStmt, t.correction, t.ref)
  );

  const filteredSkips = study.skipItems.filter(
    (s) => matchChapter(s.chapter) && matchQuery(s.chapter, s.ref, s.content, s.reason)
  );

  const filteredChapters = study.chapters.filter((ch) =>
    chapterFilter === 'all' ? true : ch.chapterNum === chapterFilter
  );

  const filteredSlides = slides.filter(
    (s) =>
      (chapterFilter === 'all' || s.chapterNum === chapterFilter) &&
      matchQuery(s.caption, s.role, `ch.${s.chapterNum}`, `slide ${s.page}`, s.linkedQuestions.join(' '), s.notes.join(' '))
  );

  return (
    <div className="space-y-5">
      {/* Header + Search */}
      <section className="card-surface rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              學習中心與高頻 PPT 圖鑑
            </h1>
            <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
              考訊強調原核/真核差異與粗體名詞；138 張精選投影片僅於此處載入，不影響刷題區切換速度
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <MagnifyingGlass
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋酵素、藥物、Slide 頁碼..."
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]"
            />
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="學習中心分頁">
          {SUB_TABS.map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[var(--brand-solid)] text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon size={16} weight={active ? 'bold' : 'regular'} className="shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Chapter Filter Chips (for relevant tabs) */}
        {subTab !== 'prok_euk' && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChapterFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                chapterFilter === 'all'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-border)]'
                  : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              全 7 章
            </button>
            {[1, 2, 3, 4, 5, 6, 7].map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChapterFilter(ch)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  chapterFilter === ch
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-border)]'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {CHAPTER_TINY_NAMES[ch]}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* TAB 1: Prokaryote vs Eukaryote 4 Master Tables */}
      {subTab === 'prok_euk' && (
        <div className="space-y-6">
          {study.prokEukTables.map((table, idx) => {
            const rows = deferredQuery
              ? table.rows.filter((r) => r.some((cell) => cell.toLowerCase().includes(deferredQuery)))
              : table.rows;
            return (
              <section key={idx} className="card-surface rounded-2xl p-4 sm:p-5 space-y-3">
                <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  {cleanLeadingEmoji(table.title)}
                </h2>
                {rows.length > 0 ? (
                  <ResponsiveTable title={table.title} headers={table.headers} rows={rows} />
                ) : (
                  <p className="text-sm text-[var(--text-secondary)]">此表無符合「{query}」的列。</p>
                )}
                {table.traps && table.traps.length > 0 && (
                  <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--status-warning)]">
                      <Warning size={15} weight="fill" aria-hidden="true" />
                      本表常考混搭陷阱
                    </div>
                    <ul className="space-y-1 text-sm text-[var(--text-primary)]">
                      {table.traps.map((t, tIdx) => (
                        <li key={tIdx} className="leading-relaxed">
                          • {renderRichText(cleanLeadingEmoji(t))}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* TAB 2: 47 Untested High-Risk Radar + 3 Cross-Chapter Tables */}
      {subTab === 'radar' && (
        <div className="space-y-6">
          <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)] sm:text-lg">
                <Lightning size={19} weight="fill" className="text-[var(--status-warning)]" aria-hidden="true" />
                老師口頭強調・未出高危預測雷達（{filteredRadar.length} 項）
              </h2>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {filteredRadar.map((item, idx) => (
                <article
                  key={idx}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                      {item.chapter}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--text-secondary)]">
                      <Clock size={12} aria-hidden="true" />
                      {item.ref}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                    {renderRichText(item.content)}
                  </p>
                  {item.tag && (
                    <div className="inline-flex items-center rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-warning)]">
                      {cleanLeadingEmoji(item.tag)}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>

          {study.crossTables.map((table, idx) => {
            const rows = deferredQuery
              ? table.rows.filter((r) => r.some((cell) => cell.toLowerCase().includes(deferredQuery)))
              : table.rows;
            return (
              <section key={idx} className="card-surface rounded-2xl p-4 sm:p-5 space-y-3">
                <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  {cleanLeadingEmoji(table.title)}
                </h2>
                {rows.length > 0 ? (
                  <ResponsiveTable title={table.title} headers={table.headers} rows={rows} />
                ) : (
                  <p className="text-sm text-[var(--text-secondary)]">無符合搜尋條件的資料列。</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* TAB 3: Traps Flip Cards (40 Exam Traps + 36 Oral Traps) + Skip List */}
      {subTab === 'traps' && (
        <div className="space-y-5">
          <div className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
            <span className="text-sm font-medium text-[var(--text-primary)]">
              共 {filteredTraps.length} 張陷阱反殺卡（點卡片翻開正解與出處）
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setHideAnswers((v) => !v);
                  setRevealedTraps({});
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                {hideAnswers ? (
                  <>
                    <Eye size={15} aria-hidden="true" />
                    全部顯示正解
                  </>
                ) : (
                  <>
                    <EyeSlash size={15} aria-hidden="true" />
                    遮蔽正解自測
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredTraps.map((trap) => {
              const isOpen = !hideAnswers || Boolean(revealedTraps[trap.id]);
              return (
                <article
                  key={trap.id}
                  className="card-surface flex flex-col justify-between rounded-xl p-4 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          trap.category === 'oral_trap'
                            ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                            : 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                        }`}
                      >
                        {trap.category === 'oral_trap' ? '課堂口頭陷阱' : '似是而非陷阱'}
                      </span>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {trap.ref || trap.chapterLabel}
                      </span>
                    </div>
                    <p className="text-sm font-medium leading-relaxed text-[var(--status-danger)]">
                      錯誤敘述：{renderRichText(cleanLeadingEmoji(trap.falseStmt))}
                    </p>
                  </div>

                  {isOpen ? (
                    <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-sm leading-relaxed text-[var(--text-primary)]">
                      <div className="mb-1 text-xs font-bold text-[var(--status-success)]">正確觀念</div>
                      {renderRichText(cleanLeadingEmoji(trap.correction))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleTrap(trap.id)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
                    >
                      <Eye size={14} aria-hidden="true" />
                      先想哪裡錯，點此看正解
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Collapsible 33 Skip Items */}
          <section className="card-surface rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSkipList((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Prohibit size={17} className="text-[var(--text-muted)]" aria-hidden="true" />
                考前可跳過／低優先清單（老師原話暗示，共 {filteredSkips.length} 項）
              </span>
              {showSkipList ? (
                <CaretUp size={18} className="text-[var(--text-secondary)]" aria-hidden="true" />
              ) : (
                <CaretDown size={18} className="text-[var(--text-secondary)]" aria-hidden="true" />
              )}
            </button>
            {showSkipList && (
              <div className="border-t border-[var(--border-subtle)] p-4 grid gap-2.5 md:grid-cols-2">
                {filteredSkips.map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm"
                  >
                    <div className="mb-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-secondary)]">{s.chapter}</span>
                      <span className="font-mono">{s.ref}</span>
                    </div>
                    <div className="font-medium text-[var(--text-primary)]">{s.content}</div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">{s.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: Chapter Bold Summaries (Ch.1-7) */}
      {subTab === 'chapters' && (
        <div className="space-y-5">
          {filteredChapters.map((ch) => (
            <section key={ch.chid} className="card-surface rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">{ch.title}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                    {ch.bm114Range && (
                      <span className="rounded bg-[var(--brand-soft)] px-2 py-0.5 font-mono font-medium text-[var(--brand-primary)]">
                        {ch.bm114Range}
                      </span>
                    )}
                    {ch.durationMin ? (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock size={12} aria-hidden="true" />
                        課堂錄影 {ch.durationMin} 分鐘
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {ch.teacherMustKnow.length > 0 && (
                <div className="rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)] p-3.5">
                  <div className="mb-1.5 text-xs font-bold text-[var(--brand-primary)]">
                    老師課堂點名必考重點
                  </div>
                  <ul className="space-y-1 text-sm leading-relaxed text-[var(--text-primary)]">
                    {ch.teacherMustKnow.map((m, i) => (
                      <li key={i}>• {renderRichText(cleanLeadingEmoji(m))}</li>
                    ))}
                  </ul>
                </div>
              )}

              {ch.topics.length > 0 && (
                <div className="grid gap-3 md:grid-cols-2">
                  {ch.topics.map((topic, tIdx) => (
                    <div
                      key={tIdx}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2"
                    >
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">{topic.title}</h3>
                      <ul className="space-y-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {topic.bullets.map((b, bIdx) => (
                          <li key={bIdx}>• {renderRichText(cleanLeadingEmoji(b))}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {ch.quickTable && ch.quickTable.rows.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {ch.quickTable.title || `Ch.${ch.chapterNum} 速查表`}
                  </h3>
                  <ResponsiveTable
                    title={ch.quickTable.title || `Ch.${ch.chapterNum} 速查表`}
                    headers={ch.quickTable.headers}
                    rows={ch.quickTable.rows}
                  />
                </div>
              )}

              {ch.tier1MustKnow && ch.tier1MustKnow.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    課堂逐字稿一級必背（{ch.tier1MustKnow.length} 項）
                  </h3>
                  <div className="grid gap-2.5 md:grid-cols-2">
                    {ch.tier1MustKnow.map((item, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-[var(--brand-primary)]">{item.ref}</span>
                          {item.tag && (
                            <span className="rounded bg-[var(--status-warning-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-warning)]">
                              {cleanLeadingEmoji(item.tag)}
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-[var(--text-primary)]">{renderRichText(item.title)}</div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {renderRichText(item.detail)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* TAB 5: 138 High-Yield WebP PPT Gallery (ONLY place images load!) */}
      {subTab === 'slides' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1 text-sm text-[var(--text-secondary)]">
            <span>共 {filteredSlides.length} 張高頻 PPT 原圖（點擊任一投影片放大檢視與讀筆記）</span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSlides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="card-surface group overflow-hidden rounded-xl text-left transition-colors hover:border-[var(--brand-primary)]"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[var(--bg-muted)]">
                  <img
                    src={`./slides/${slide.file}`}
                    alt={cleanLeadingEmoji(slide.caption)}
                    width={1280}
                    height={720}
                    loading="lazy"
                    className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[var(--brand-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--brand-primary)]">
                      Ch.{slide.chapterNum} p.{slide.page}
                    </span>
                    {slide.linkedQuestions.slice(0, 2).map((qId) => (
                      <span
                        key={qId}
                        className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                      >
                        {qId}
                      </span>
                    ))}
                  </div>
                  <p className="line-clamp-2 text-xs font-medium leading-snug text-[var(--text-primary)]">
                    {cleanLeadingEmoji(slide.caption)}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <SlideLightbox
            slides={filteredSlides}
            activeIndex={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
            onNavigate={(nextIdx) => setLightboxIdx(nextIdx)}
          />
        </section>
      )}
    </div>
  );
};
