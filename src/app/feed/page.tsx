"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  useMemo,
  useCallback,
  Suspense,
} from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Share2,
  Clock,
  User,
  Search,
  X,
  Check,
  Heart,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { HighlightText } from "../components/HighlightsText";

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

interface Poem {
  id: string;
  title: string;
  body: string;
  author: string;
  category: string;
  language?: string;
  tags?: string[];
  likes?: number;
  shares?: number;
  comments?: number;
  created_at: string;
  updated_at?: string;
}

interface LocalEngagement {
  likedIds: string[];
  sharedIds: string[];
  readIds: string[];
  likeDeltas: Record<string, number>;
  shareDeltas: Record<string, number>;
  readCounts: Record<string, number>;
}

interface RankedPoem extends Poem {
  effectiveLikes: number;
  effectiveShares: number;
  effectiveReads: number;
}

interface SubmissionTagRow {
  submission_id?: string;
  tag?: { name?: string | null; slug?: string | null } | null;
}

const ENGAGEMENT_STORAGE_KEY = "stanza_feed_engagement_v1";

const DEFAULT_ENGAGEMENT: LocalEngagement = {
  likedIds: [],
  sharedIds: [],
  readIds: [],
  likeDeltas: {},
  shareDeltas: {},
  readCounts: {},
};

const fallbackPoems: Poem[] = [
  {
    id: "1",
    category: "Philosophy",
    language: "english",
    title: "The Importance of Critical Thinking",
    body: "Critical thinking is the intellect's compass through uncertainty. It demands that we scrutinize assumptions, measure evidence without bias, and embrace truth over comfort.",
    author: "John Doe",
    tags: ["Philosophy", "Life", "Wisdom"],
    likes: 0,
    shares: 0,
    created_at: "2026-08-05T00:00:00Z",
    updated_at: "2026-08-06T00:00:00Z",
  },
];

const categoryTagsFallback: Record<string, string[]> = {
  philosophy: ["Philosophy", "Life", "Wisdom"],
  "free verse": ["FreeVerse", "Poetry", "Soul"],
  reflections: ["Reflections", "Memory", "Mind"],
  "nature & sea": ["Nature", "Sea", "Beauty"],
  sonnets: ["Sonnets", "Love", "Classical"],
  elegies: ["Elegies", "Grief", "Memory"],
  "urban life": ["Urban", "Society", "Modern"],
  nocturne: ["Nocturne", "Night", "Dreams"],
};

/* -------------------------------------------------------------------------- */
/*                            Engagement Persistence                          */
/* -------------------------------------------------------------------------- */

function readLocalEngagement(): LocalEngagement {
  if (typeof window === "undefined") return DEFAULT_ENGAGEMENT;
  try {
    const raw = window.localStorage.getItem(ENGAGEMENT_STORAGE_KEY);
    if (!raw) return DEFAULT_ENGAGEMENT;
    const parsed = JSON.parse(raw) as Partial<LocalEngagement>;
    return {
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
      sharedIds: Array.isArray(parsed.sharedIds) ? parsed.sharedIds : [],
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
      likeDeltas:
        parsed.likeDeltas && typeof parsed.likeDeltas === "object"
          ? parsed.likeDeltas
          : {},
      shareDeltas:
        parsed.shareDeltas && typeof parsed.shareDeltas === "object"
          ? parsed.shareDeltas
          : {},
      readCounts:
        parsed.readCounts && typeof parsed.readCounts === "object"
          ? parsed.readCounts
          : {},
    };
  } catch {
    return DEFAULT_ENGAGEMENT;
  }
}

function writeLocalEngagement(next: LocalEngagement): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ENGAGEMENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/* -------------------------------------------------------------------------- */
/*                        Internal Fair Feed Algorithm                        */
/* -------------------------------------------------------------------------- */

function rankPoemsInternally(
  poems: Poem[],
  engagement: LocalEngagement
): RankedPoem[] {
  if (poems.length === 0) return [];

  const nowMs = Date.now();
  const dayMs = 1000 * 60 * 60 * 24;

  const enriched = poems.map((p) => {
    const dbLikes = typeof p.likes === "number" ? p.likes : 0;
    const dbShares = typeof p.shares === "number" ? p.shares : 0;
    const dbComments = typeof p.comments === "number" ? p.comments : 0;

    const effectiveLikes = Math.max(
      0,
      dbLikes + (engagement.likeDeltas[p.id] || 0)
    );
    const effectiveShares = Math.max(
      0,
      dbShares + (engagement.shareDeltas[p.id] || 0)
    );
    const effectiveReads = engagement.readCounts[p.id] || 0;

    const interactionScore =
      effectiveShares * 5 +
      effectiveLikes * 3 +
      dbComments * 2 +
      effectiveReads * 1.5;

    const createdMs = p.created_at ? new Date(p.created_at).getTime() : nowMs;
    const ageDays = Math.max(0, (nowMs - createdMs) / dayMs);

    return {
      ...p,
      effectiveLikes,
      effectiveShares,
      effectiveReads,
      interactionScore,
      createdMs,
      ageDays,
    };
  });

  const byNewest = [...enriched].sort((a, b) => b.createdMs - a.createdMs);
  const latestItem = byNewest[0];

  const engagedPool = enriched
    .filter((item) => item.interactionScore > 0)
    .sort((a, b) => {
      const scoreA =
        Math.log2(1 + a.interactionScore) / Math.pow(1 + a.ageDays / 14, 0.4);
      const scoreB =
        Math.log2(1 + b.interactionScore) / Math.pow(1 + b.ageDays / 14, 0.4);
      if (Math.abs(scoreB - scoreA) > 0.001) return scoreB - scoreA;
      return b.createdMs - a.createdMs;
    });

  const unengagedNewest = byNewest.filter((item) => item.interactionScore === 0);

  const leadRecentCount = Math.min(3, unengagedNewest.length);
  const discoveryQueue: typeof enriched = unengagedNewest.slice(
    0,
    leadRecentCount
  );
  let left = leadRecentCount;
  let right = unengagedNewest.length - 1;
  let pickRecent = false;

  while (left <= right) {
    if (pickRecent) {
      discoveryQueue.push(unengagedNewest[left++]);
    } else {
      discoveryQueue.push(unengagedNewest[right--]);
    }
    pickRecent = !pickRecent;
  }

  const placed = new Set<string>();
  const ordered: RankedPoem[] = [];

  const pushUnique = (item: RankedPoem | undefined) => {
    if (!item || placed.has(item.id)) return;
    placed.add(item.id);
    ordered.push(item);
  };

  if (latestItem && latestItem.ageDays <= 7) {
    pushUnique(latestItem);
  }

  let eIdx = 0;
  let dIdx = 0;

  for (let k = 0; k < 2 && eIdx < engagedPool.length; k++) {
    const candidate = engagedPool[eIdx++];
    if (!placed.has(candidate.id)) pushUnique(candidate);
  }

  while (eIdx < engagedPool.length || dIdx < discoveryQueue.length) {
    for (let k = 0; k < 2 && dIdx < discoveryQueue.length; k++) {
      pushUnique(discoveryQueue[dIdx++]);
    }
    if (eIdx < engagedPool.length) {
      pushUnique(engagedPool[eIdx++]);
    }
  }

  return ordered;
}

/* -------------------------------------------------------------------------- */
/*                          Background Art & Decor                            */
/* -------------------------------------------------------------------------- */

function BackgroundArt() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0">
      <div className="absolute top-[20%] left-[10%] w-[220px] lg:w-[340px] h-[220px] lg:h-[340px] bg-amber-100 rounded-full blur-3xl opacity-80 mix-blend-screen" />
      <div className="absolute top-[6%] left-[-2%] w-[340px] lg:w-[600px] h-[340px] lg:h-[600px] bg-amber-200/45 rounded-full blur-3xl mix-blend-soft-light" />

      <div className="absolute bottom-0 left-0 w-[220px] sm:w-[360px] lg:w-[480px] h-auto opacity-[0.2] mix-blend-multiply">
        <img
          src="/tree.webp"
          alt=""
          aria-hidden="true"
          className="w-full h-auto object-contain object-bottom select-none"
        />
      </div>

      <svg
        className="absolute top-20 sm:top-14 left-[52%] sm:left-[44%] w-24 sm:w-32 md:w-36 h-auto text-[#2C2723] opacity-20 z-10 pointer-events-none"
        viewBox="0 0 200 120"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M30,40 Q45,20 60,35 Q75,20 90,40 Q75,32 60,42 Q45,32 30,40 Z" />
        <path d="M100,20 Q112,5 125,16 Q137,5 150,20 Q137,13 125,22 Q112,13 100,20 Z" />
        <path d="M145,50 Q153,38 162,47 Q171,38 180,50 Q171,44 162,51 Q153,44 145,50 Z" />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Minimal Stream Card                            */
/* -------------------------------------------------------------------------- */

interface StreamCardProps {
  poem: RankedPoem;
  index: number;
  isExpanded: boolean;
  isLiked: boolean;
  copiedId: string | null;
  searchQuery: string;
  onToggleExpand: (id: string, cardEl: HTMLElement | null) => void;
  onLike: (poem: RankedPoem) => void;
  onShare: (poem: RankedPoem) => void;
  onTagClick: (tag: string) => void;
  formatDate: (d?: string) => string;
}

function StreamCard({
  poem,
  index,
  isExpanded,
  isLiked,
  copiedId,
  searchQuery,
  onToggleExpand,
  onLike,
  onShare,
  onTagClick,
  formatDate,
}: StreamCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const bodyTextRef = useRef<HTMLParagraphElement | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const getCollapsedMaxHeight = () => {
    if (typeof window === "undefined") return 210;
    if (window.innerWidth >= 1024) return 290;
    if (window.innerWidth >= 640) return 245;
    return 210;
  };

  const measureOverflow = useCallback(() => {
    const text = bodyTextRef.current;
    if (!text) return;
    const cap = getCollapsedMaxHeight();
    setHasMore(text.scrollHeight > cap + 4 || poem.body.length > 380);
  }, [poem.body]);

  useLayoutEffect(() => {
    measureOverflow();
    if (typeof window === "undefined") return;
    window.addEventListener("resize", measureOverflow);
    return () => window.removeEventListener("resize", measureOverflow);
  }, [measureOverflow]);

  const collapsedHeight = getCollapsedMaxHeight();

  return (
    <motion.article
      ref={cardRef}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{
        duration: 0.42,
        delay: Math.min(index * 0.025, 0.12),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="w-full max-w-2xl lg:max-w-3xl mx-auto px-5 py-7 sm:px-9 sm:py-9 lg:px-14 lg:py-11 rounded-[26px] lg:rounded-[30px] bg-[#FAF8F2]/92 backdrop-blur-sm border border-[#E8E3D9] hover:border-[#D9D1C4] shadow-[0_10px_32px_-22px_rgba(44,39,35,0.14)] transition-colors flex flex-col items-center text-center"
    >
      {/* Category & Title */}
      <div className="space-y-1.5 sm:space-y-2 w-full">
        <span className="text-xs sm:text-sm font-serif italic tracking-wide text-[#786F66] block">
          {poem.category || "General"}
        </span>

        <h2 className="font-serif text-xl sm:text-2xl lg:text-[29px] font-medium text-[#2C2723] max-w-2xl mx-auto leading-snug">
          <HighlightText text={poem.title} query={searchQuery} />
        </h2>
      </div>

      {/* Verse Body */}
      <div className="w-full max-w-2xl mt-5 sm:mt-6 flex flex-col items-center">
        <div
          className="w-full relative overflow-hidden transition-[max-height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            maxHeight: isExpanded
              ? `${(bodyTextRef.current?.scrollHeight ?? 2000) + 24}px`
              : `${collapsedHeight}px`,
          }}
        >
          <p
            ref={bodyTextRef}
            className="font-serif text-[15px] sm:text-[17px] lg:text-[18px] text-[#36312C] leading-[1.8] whitespace-pre-line italic text-center px-1"
          >
            <HighlightText text={poem.body} query={searchQuery} />
          </p>

          {!isExpanded && hasMore && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#FAF8F2] via-[#FAF8F2]/85 to-transparent"
            />
          )}
        </div>

        {hasMore && (
          <button
            type="button"
            onClick={() => onToggleExpand(poem.id, cardRef.current)}
            className="mt-3 px-3 py-1 rounded-full text-xs sm:text-sm font-serif italic text-[#8C3A32] hover:text-[#5C241E] hover:bg-[#F2ECE2]/70 underline underline-offset-4 transition-colors cursor-pointer"
          >
            {isExpanded ? "Read less" : "Read more"}
          </button>
        )}

        {/* Tags */}
        {poem.tags && poem.tags.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-4 mt-5 border-t border-[#ECE7DD]/80 w-full">
            {(isExpanded ? poem.tags : poem.tags.slice(0, 4)).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagClick(tag)}
                className="text-xs sm:text-sm font-sans font-medium text-[#8C3A32] hover:text-[#5C241E] hover:underline transition-colors cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer: Author, Date, Like & Share */}
      <div className="w-full flex flex-row items-center justify-between gap-3 pt-4 mt-5 border-t border-[#ECE7DD] text-xs text-[#786F66] font-serif">
        <div className="flex flex-col items-start gap-0.5 text-left min-w-0">
          <div className="flex items-center gap-1.5 text-[#2C2723] font-medium truncate max-w-full">
            <User className="w-3.5 h-3.5 text-[#8C827A] shrink-0" />
            <span className="truncate">
              Author: {poem.author || "Anonymous"}
            </span>
          </div>
          {poem.created_at && (
            <div className="flex items-center gap-1.5 text-[#8C827A] text-[11px] font-mono">
              <Clock className="w-3 h-3 shrink-0" />
              <span>Last Updated: {formatDate(poem.created_at)}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onLike(poem)}
            aria-label={isLiked ? "Unlike poem" : "Like poem"}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full transition-colors border cursor-pointer ${
              isLiked
                ? "text-[#8C3A32] bg-[#8C3A32]/10 border-[#8C3A32]/25"
                : "text-[#665E56] hover:bg-[#F2EFE8] border-transparent hover:border-[#E4DFD5]"
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 transition-transform active:scale-90 ${
                isLiked ? "fill-[#8C3A32] text-[#8C3A32]" : ""
              }`}
            />
            {poem.effectiveLikes > 0 && (
              <span className="text-[11px] font-mono">
                {poem.effectiveLikes}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onShare(poem)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-[#F2EFE8] text-[#665E56] transition-colors border border-transparent hover:border-[#E4DFD5] shrink-0 cursor-pointer"
          >
            {copiedId === poem.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-xs font-serif text-emerald-700">
                  Copied!
                </span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span className="text-xs font-serif">
                  {poem.effectiveShares > 0 ? poem.effectiveShares : "Share"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </motion.article>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Feed Content                                */
/* -------------------------------------------------------------------------- */

function FeedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q") || "";
  const targetPoemId = searchParams.get("id") || "";

  const [rawPoems, setRawPoems] = useState<Poem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [engagement, setEngagement] = useState<LocalEngagement>(() =>
    readLocalEngagement()
  );
  const [rankingEngagement] = useState<LocalEngagement>(() =>
    readLocalEngagement()
  );

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const didInitialDeepLinkScroll = useRef(false);

  const fetchFeedPoems = useCallback(
    async (queryText: string): Promise<Poem[]> => {
      if (!supabase) {
        if (!queryText.trim()) return fallbackPoems;
        const q = queryText.toLowerCase().replace(/^#/, "");
        return fallbackPoems.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.body.toLowerCase().includes(q) ||
            p.author.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.tags?.some((t) => t.toLowerCase().includes(q))
        );
      }

      let queryBuilder = supabase.from("poems").select("*");
      const cleanQuery = queryText.trim().toLowerCase().replace(/^#/, "");
      if (cleanQuery) {
        const term = `%${cleanQuery}%`;
        queryBuilder = queryBuilder.or(
          `title.ilike.${term},body.ilike.${term},author.ilike.${term},category.ilike.${term}`
        );
      }

      const { data, error } = await queryBuilder.order("created_at", {
        ascending: false,
      });

      let basePoems: Poem[] = [];
      if (error) {
        const fallback = await queryBuilder;
        basePoems = fallback.error
          ? fallbackPoems
          : ((fallback.data as Poem[]) || []);
      } else {
        basePoems = (data as Poem[]) || [];
      }

      const tagsByPoemId: Record<string, string[]> = {};
      try {
        const { data: stData } = await supabase
          .from("submission_tags")
          .select("submission_id, tag:tags(name, slug)");

        if (stData) {
          (stData as SubmissionTagRow[]).forEach((row) => {
            const tagName = row.tag?.name;
            if (row.submission_id && tagName) {
              if (!tagsByPoemId[row.submission_id]) {
                tagsByPoemId[row.submission_id] = [];
              }
              if (!tagsByPoemId[row.submission_id].includes(tagName)) {
                tagsByPoemId[row.submission_id].push(tagName);
              }
            }
          });
        }
      } catch {
        // Ignore if submission_tags table unavailable
      }

      let resolved: Poem[] = basePoems.map((p) => {
        let tags: string[] = [];
        const rawTags = p.tags as unknown;
        if (Array.isArray(rawTags) && rawTags.length > 0) {
          tags = rawTags.map((t) => String(t));
        } else if (typeof rawTags === "string" && rawTags.trim().length > 0) {
          tags = rawTags
            .split(",")
            .map((t) => t.trim().replace(/^#/, ""))
            .filter(Boolean);
        } else if (tagsByPoemId[p.id] && tagsByPoemId[p.id].length > 0) {
          tags = tagsByPoemId[p.id];
        } else {
          const catKey = (p.category || "").toLowerCase().trim();
          tags = categoryTagsFallback[catKey] || [
            p.category || "Poetry",
            "Anthology",
          ];
        }

        return { ...p, tags };
      });

      if (cleanQuery) {
        resolved = resolved.filter((p) => {
          return (
            p.title.toLowerCase().includes(cleanQuery) ||
            p.body.toLowerCase().includes(cleanQuery) ||
            p.author.toLowerCase().includes(cleanQuery) ||
            p.category.toLowerCase().includes(cleanQuery) ||
            p.tags?.some((t) => t.toLowerCase().includes(cleanQuery))
          );
        });
      }

      return resolved;
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      setLoading(true);
      try {
        const items = await fetchFeedPoems(searchQuery);
        if (!cancelled) {
          setRawPoems(items);
          setExpandedId(null);
        }
      } catch (err) {
        console.error("Error fetching poems:", err);
        if (!cancelled) setRawPoems(fallbackPoems);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [searchQuery, fetchFeedPoems]);

  const rankedPoems = useMemo(() => {
    return rankPoemsInternally(rawPoems, rankingEngagement);
  }, [rawPoems, rankingEngagement]);

  const displayPoems: RankedPoem[] = useMemo(() => {
    return rankedPoems.map((p) => {
      const dbLikes = typeof p.likes === "number" ? p.likes : 0;
      const dbShares = typeof p.shares === "number" ? p.shares : 0;
      return {
        ...p,
        effectiveLikes: Math.max(
          0,
          dbLikes + (engagement.likeDeltas[p.id] || 0)
        ),
        effectiveShares: Math.max(
          0,
          dbShares + (engagement.shareDeltas[p.id] || 0)
        ),
        effectiveReads: engagement.readCounts[p.id] || 0,
      };
    });
  }, [rankedPoems, engagement]);

  useEffect(() => {
    if (
      !loading &&
      targetPoemId &&
      displayPoems.length > 0 &&
      !didInitialDeepLinkScroll.current
    ) {
      const el = cardRefs.current[targetPoemId];
      if (el) {
        didInitialDeepLinkScroll.current = true;
        requestAnimationFrame(() => {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      }
    }
  }, [loading, targetPoemId, displayPoems]);

  const syncEngagementRpc = async (
    poemId: string,
    metric: "likes" | "shares",
    delta: number
  ) => {
    if (!supabase) return;
    try {
      await supabase.rpc("increment_poem_engagement", {
        p_poem_id: poemId,
        p_metric: metric,
        p_delta: delta,
      });
    } catch {
      // Local engagement persistence works even if RPC migration isn't applied yet
    }
  };

  const handleLike = (poem: RankedPoem) => {
    const alreadyLiked = engagement.likedIds.includes(poem.id);
    const delta = alreadyLiked ? -1 : 1;

    const next: LocalEngagement = {
      ...engagement,
      likedIds: alreadyLiked
        ? engagement.likedIds.filter((id) => id !== poem.id)
        : [...engagement.likedIds, poem.id],
      likeDeltas: {
        ...engagement.likeDeltas,
        [poem.id]: (engagement.likeDeltas[poem.id] || 0) + delta,
      },
    };

    setEngagement(next);
    writeLocalEngagement(next);
    void syncEngagementRpc(poem.id, "likes", delta);
  };

  const handleShare = async (poem: RankedPoem) => {
    const shareUrl = `${window.location.origin}/feed?id=${poem.id}`;
    const shareData = {
      title: poem.title,
      text: `Read "${poem.title}" by ${poem.author || "Anonymous"} on Poetic Stream`,
      url: shareUrl,
    };

    let shared = false;
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        shared = true;
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Error sharing content:", err);
        }
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedId(poem.id);
        setTimeout(() => setCopiedId(null), 2000);
        shared = true;
      } catch (err) {
        console.error("Failed to copy link:", err);
      }
    }

    if (shared) {
      const next: LocalEngagement = {
        ...engagement,
        sharedIds: engagement.sharedIds.includes(poem.id)
          ? engagement.sharedIds
          : [...engagement.sharedIds, poem.id],
        shareDeltas: {
          ...engagement.shareDeltas,
          [poem.id]: (engagement.shareDeltas[poem.id] || 0) + 1,
        },
      };
      setEngagement(next);
      writeLocalEngagement(next);
      void syncEngagementRpc(poem.id, "shares", 1);
    }
  };

  const handleToggleExpand = (id: string, cardEl: HTMLElement | null) => {
    const isCollapsing = expandedId === id;

    if (!isCollapsing) {
      const next: LocalEngagement = {
        ...engagement,
        readIds: engagement.readIds.includes(id)
          ? engagement.readIds
          : [...engagement.readIds, id],
        readCounts: {
          ...engagement.readCounts,
          [id]: (engagement.readCounts[id] || 0) + 1,
        },
      };
      setEngagement(next);
      writeLocalEngagement(next);
      setExpandedId(id);
      return;
    }

    // When collapsing ("Read less") after scrolling down, bring this poem card back into comfortable view
    setExpandedId(null);

    if (cardEl) {
      requestAnimationFrame(() => {
        const rect = cardEl.getBoundingClientRect();
        const topMargin = 88;
        if (rect.top < topMargin || rect.bottom > window.innerHeight) {
          const targetScrollY = Math.max(
            0,
            window.scrollY + rect.top - topMargin
          );
          window.scrollTo({ top: targetScrollY, behavior: "smooth" });
        }
      });
    }
  };

  const handleClearSearch = () => {
    router.push("/feed");
  };

  const handleTagClick = (tag: string) => {
    router.push(`/feed?q=${encodeURIComponent(tag)}`);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-8 lg:space-y-10 relative z-10">
      {/* Header Accent */}
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="text-center space-y-1.5 max-w-2xl mx-auto"
      >
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F2EFE9] border border-[#E5E0D8] text-[11px] font-mono tracking-widest uppercase text-[#8C827A]">
          Anthology Feed
        </span>
        <h1 className="text-3xl sm:text-4xl lg:text-[42px] italic text-[#2C2723] font-serif tracking-tight">
          Poetic Stream
        </h1>
        <p className="text-xs sm:text-sm lg:text-[15px] text-[#786F66] italic font-serif">
          A synchronized river of contemplative thought, verse, and quiet
          observation.
        </p>
      </motion.header>

      {/* Active Search Banner */}
      {searchQuery && (
        <div className="max-w-2xl lg:max-w-3xl mx-auto flex items-center justify-between px-5 py-3 rounded-2xl bg-[#F4F0E9] border border-[#E4DDD3]">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-serif text-[#2C2723]">
            <Search className="w-4 h-4 text-[#8C827A]" />
            <span>
              Showing results for:{" "}
              <strong className="font-medium italic text-[#1A1816]">
                &ldquo;{searchQuery}&rdquo;
              </strong>
            </span>
            {!loading && (
              <span className="text-xs text-[#8C827A] font-mono ml-1">
                ({displayPoems.length})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleClearSearch}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-serif text-[#786F66] hover:text-[#2C2723] rounded-lg hover:bg-[#EAE4DA] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Full-Page Scrollable Stream */}
      {loading ? (
        <div className="space-y-6 lg:space-y-8">
          {[0, 1].map((n) => (
            <div
              key={n}
              className="w-full max-w-2xl lg:max-w-3xl mx-auto h-[340px] p-8 sm:p-10 rounded-[26px] bg-[#FAF8F2] border border-[#E8E3D9] animate-pulse flex flex-col justify-between items-center"
            >
              <div className="h-4 w-24 bg-[#EAE5DC] rounded" />
              <div className="h-7 w-2/3 bg-[#EAE5DC] rounded" />
              <div className="w-full h-28 bg-[#F2EDE3] rounded-xl" />
              <div className="w-full flex justify-between pt-4 border-t border-[#ECE7DD]">
                <div className="h-3 w-1/3 bg-[#EAE5DC] rounded" />
                <div className="h-6 w-20 bg-[#EAE5DC] rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : displayPoems.length === 0 ? (
        <div className="max-w-2xl lg:max-w-3xl mx-auto text-center p-12 rounded-[26px] bg-[#FAF8F2] border border-[#E8E3D9] flex flex-col items-center gap-3">
          <Search className="w-8 h-8 text-[#B0A69A]" />
          <p className="font-serif text-[#2C2723] text-base sm:text-lg">
            {searchQuery
              ? `No matches found for "${searchQuery}"`
              : "No poems published yet."}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="mt-2 text-xs font-serif text-[#8C827A] underline underline-offset-4 hover:text-[#2C2723] cursor-pointer"
            >
              Clear query to view all posts
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-7 lg:space-y-8">
          {displayPoems.map((poem, index) => (
            <div
              key={poem.id}
              ref={(el) => {
                cardRefs.current[poem.id] = el;
              }}
            >
              <StreamCard
                poem={poem}
                index={index}
                isExpanded={expandedId === poem.id}
                isLiked={engagement.likedIds.includes(poem.id)}
                copiedId={copiedId}
                searchQuery={searchQuery}
                onToggleExpand={handleToggleExpand}
                onLike={handleLike}
                onShare={handleShare}
                onTagClick={handleTagClick}
                formatDate={formatDate}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FeedPage() {
  return (
    <div className="relative min-h-screen">
      <BackgroundArt />

      <Suspense
        fallback={
          <div className="p-12 text-center font-serif text-[#786F66] relative z-10">
            Loading stream...
          </div>
        }
      >
        <FeedContent />
      </Suspense>
    </div>
  );
}