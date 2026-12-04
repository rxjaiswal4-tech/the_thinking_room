"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  Suspense,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabaseClient";
import CategoriesMenu from "../components/CategoriesMenu";
import { Navigation } from "../components/Navigation";
import {
  User,
  Calendar,
  Clock,
  Share2,
  Sparkles,
  Check,
  Globe,
  ArrowUp,
} from "lucide-react";

interface Poem {
  id: string;
  title: string;
  body: string;
  author: string;
  category: string;
  language?: string;
  tags?: string[];
  created_at: string;
  updated_at?: string;
}

const LANGUAGE_DISPLAY: Record<string, string> = {
  english: "English",
  hindi: "Hindi",
  nepali: "Nepali",
  urdu: "Urdu",
};

function CategoriesContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category");
  const initialLanguage = searchParams.get("language")?.toLowerCase() || null;

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    initialLanguage ? null : initialCategory
  );
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(
    initialLanguage
  );
  const [poems, setPoems] = useState<Poem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const menuRef = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const hasAutoScrolledInitial = useRef(false);

  const scrollToResults = useCallback(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
    });
  }, []);

  const scrollToCategories = useCallback(() => {
    menuRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, []);

  // Auto-scroll on initial load only if opened with an explicit ?category= or ?language= URL
  useEffect(() => {
    if (
      !hasAutoScrolledInitial.current &&
      (initialCategory || initialLanguage)
    ) {
      hasAutoScrolledInitial.current = true;
      scrollToResults();
    }
  }, [initialCategory, initialLanguage, scrollToResults]);

  useEffect(() => {
    let isCancelled = false;

    async function fetchFilteredPoems() {
      setLoading(true);

      if (!supabase) {
        if (!isCancelled) setLoading(false);
        return;
      }

      try {
        let query = supabase.from("poems").select("*");

        if (selectedLanguage) {
          query = query.eq("language", selectedLanguage.toLowerCase());
        } else if (selectedCategory) {
          if (selectedCategory.toLowerCase() === "general") {
            query = query.or("category.ilike.General,category.is.null,category.eq.");
          } else {
            query = query.ilike("category", selectedCategory.trim());
          }
        }

        const { data: initialData, error } = await query.order("created_at", {
          ascending: false,
        });
        let data = initialData;

        if (error) {
          // If language column doesn't exist yet, fall back cleanly
          if (selectedLanguage && error.message?.includes("language")) {
            const fallback = await supabase
              .from("poems")
              .select("*")
              .order("created_at", { ascending: false });
            data = fallback.data;
          } else {
            const fallback = await query;
            data = fallback.data;
          }
        }

        if (isCancelled) return;

        if (data) {
          // Fetch relational tags from submission_tags
          const tagsByPoemId: Record<string, string[]> = {};
          try {
            const { data: stData } = await supabase
              .from("submission_tags")
              .select("submission_id, tag:tags(name)");
            if (stData) {
              (stData as { submission_id?: string; tag?: { name?: string } | null }[]).forEach((row) => {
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
            // ignore
          }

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

          const formatted = (data as Poem[]).map((p) => {
            let tags: string[] = [];
            if (Array.isArray(p.tags) && p.tags.length > 0) {
              tags = p.tags;
            } else if (tagsByPoemId[p.id] && tagsByPoemId[p.id].length > 0) {
              tags = tagsByPoemId[p.id];
            } else {
              const catKey = (p.category || "").toLowerCase().trim();
              tags = categoryTagsFallback[catKey] || [
                p.category || "Poetry",
                "Anthology",
              ];
            }
            return {
              ...p,
              tags,
            };
          });

          if (!isCancelled) {
            setPoems(formatted as Poem[]);
          }
        }
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    fetchFilteredPoems();

    return () => {
      isCancelled = true;
    };
  }, [selectedCategory, selectedLanguage]);

  const handleSelectCategory = (category: string | null) => {
    setSelectedCategory(category);
    setSelectedLanguage(null);

    if (typeof window !== "undefined") {
      const url = category
        ? `/categories?category=${encodeURIComponent(category)}`
        : "/categories";
      window.history.replaceState(null, "", url);
    }

    scrollToResults();
  };

  const handleSelectLanguage = (language: string | null) => {
    setSelectedLanguage(language);
    setSelectedCategory(null);

    if (typeof window !== "undefined") {
      const url = language
        ? `/categories?language=${encodeURIComponent(language)}`
        : "/categories";
      window.history.replaceState(null, "", url);
    }

    scrollToResults();
  };

  const handleShare = async (poem: Poem) => {
    const shareUrl = `${window.location.origin}/feed?id=${poem.id}`;
    const shareData = {
      title: poem.title,
      text: `Read "${poem.title}" by ${poem.author || "Anonymous"} on Poetic Stream`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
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
      } catch (err) {
        console.error("Failed to copy link:", err);
      }
    }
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

  const sectionHeading = selectedLanguage
    ? `${LANGUAGE_DISPLAY[selectedLanguage] ?? selectedLanguage} Works`
    : selectedCategory
    ? `${selectedCategory} Verses`
    : "All Collection";

  const emptyMessage = selectedLanguage
    ? `No published works in ${LANGUAGE_DISPLAY[selectedLanguage] ?? selectedLanguage} yet.`
    : `No works found under "${selectedCategory || "All Categories"}".`;

  const activeFilterKey = selectedLanguage
    ? `lang:${selectedLanguage}`
    : selectedCategory
    ? `cat:${selectedCategory}`
    : "all";

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2C2A29] relative font-serif selection:bg-[#E8E2D9]">
      <Suspense fallback={<div className="h-16 bg-[#FAF7F2]" />}>
        <Navigation
          onCollapseChange={(collapsed) => setIsCollapsed(collapsed)}
        />
      </Suspense>

      <main
        className={`w-full min-h-screen transition-all duration-300 ease-in-out ${
          isCollapsed ? "lg:pl-20" : "lg:pl-72"
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-12 pb-12 space-y-12">
          <section ref={menuRef} className="bg-[#FAF7F2] scroll-mt-20">
            <CategoriesMenu
              selectedCategory={selectedCategory}
              selectedLanguage={selectedLanguage}
              onSelectCategory={handleSelectCategory}
              onSelectLanguage={handleSelectLanguage}
            />
          </section>

          <section
            ref={resultsRef}
            id="category-results"
            className="space-y-6 pt-4 scroll-mt-24 lg:scroll-mt-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3D9CC] pb-4">
              <motion.h2
                key={sectionHeading}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className="text-2xl font-serif text-[#1F1E1D] font-normal flex items-center gap-2"
              >
                {selectedLanguage && (
                  <Globe className="w-5 h-5 text-[#8C827A]" />
                )}
                <span>{sectionHeading}</span>
              </motion.h2>

              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-[#7C7775]">
                  {loading
                    ? "Loading..."
                    : `${poems.length} ${poems.length === 1 ? "result" : "results"}`}
                </span>
                <button
                  type="button"
                  onClick={scrollToCategories}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F3EFEA] border border-[#E5E0D8] text-[11px] font-serif text-[#5A5654] hover:text-[#2C2A29] hover:border-[#DCD7CE] transition-colors cursor-pointer"
                  title="Scroll back to category buttons"
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>Categories</span>
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="p-8 sm:p-12 rounded-3xl bg-[#FAFAFA] border border-[#EAE8E4] animate-pulse flex flex-col items-center gap-6"
                    >
                      <div className="h-4 w-28 bg-[#EAE5DC] rounded" />
                      <div className="h-7 w-3/4 bg-[#EAE5DC] rounded" />
                      <div className="w-full h-24 bg-[#F6F4EF] rounded-xl" />
                    </div>
                  ))}
                </motion.div>
              ) : poems.length === 0 ? (
                <motion.div
                  key={`empty-${activeFilterKey}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="text-center p-12 rounded-3xl bg-[#FAFAFA] border border-[#EAE8E4] font-serif text-[#786F66]"
                >
                  <Sparkles className="w-6 h-6 mx-auto mb-3 text-[#8C827A]" />
                  <p>{emptyMessage}</p>
                </motion.div>
              ) : (
                <motion.div
                  key={`list-${activeFilterKey}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex flex-col gap-10"
                >
                  {poems.map((poem, index) => (
                    <motion.article
                      key={poem.id}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.36,
                        delay: Math.min(index * 0.05, 0.25),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="p-8 sm:p-12 rounded-3xl bg-[#FAFAFA] border border-[#EAE8E4] shadow-sm flex flex-col items-center text-center gap-6 hover:border-[#DCD7CE] transition-colors"
                    >
                      <span className="text-xs sm:text-sm font-serif italic tracking-wide text-[#786F66]">
                        {poem.category || "General"}
                      </span>

                      <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#2C2723] max-w-2xl">
                        {poem.title}
                      </h2>

                      <div className="w-full max-w-3xl my-2 py-4 space-y-4">
                        <p className="font-serif text-base sm:text-lg text-[#38332E] leading-relaxed whitespace-pre-line italic">
                          {poem.body}
                        </p>

                        {/* YouTube-style description hashtags */}
                        {poem.tags && poem.tags.length > 0 && (
                          <div className="flex flex-wrap items-center justify-center gap-2 pt-3 border-t border-[#EAE5DC]/60">
                            {poem.tags.map((tag) => (
                              <Link
                                key={tag}
                                href={`/feed?q=${encodeURIComponent(tag)}`}
                                className="inline-flex items-center text-xs sm:text-sm font-sans font-medium text-[#8C3A32] hover:text-[#5C241E] hover:underline transition-colors cursor-pointer"
                                title={`View #${tag} in feed`}
                              >
                                #{tag}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="w-full flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4 pt-6 border-t border-[#F0ECE4] text-xs text-[#786F66] font-serif">
                        <div className="flex flex-col items-center sm:items-start gap-1 text-left">
                          <div className="flex items-center gap-1.5 text-[#2C2723] font-medium">
                            <User className="w-3.5 h-3.5 text-[#8C827A]" />
                            <span>
                              Written By: {poem.author || "Anonymous"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[#8C827A] text-[11px] font-mono">
                            <Calendar className="w-3 h-3" />
                            <span>
                              Written On: {formatDate(poem.created_at)}
                            </span>
                          </div>
                          {poem.updated_at && (
                            <div className="flex items-center gap-1.5 text-[#8C827A] text-[11px] font-mono">
                              <Clock className="w-3 h-3" />
                              <span>
                                Last Updated: {formatDate(poem.updated_at)}
                              </span>
                            </div>
                          )}
                          {poem.language && poem.language !== "english" && (
                            <div className="flex items-center gap-1.5 text-[#8C827A] text-[11px] font-mono">
                              <Globe className="w-3 h-3" />
                              <span>
                                {LANGUAGE_DISPLAY[poem.language] ??
                                  poem.language}
                              </span>
                            </div>
                          )}
                        </div>

                        <button
                          onClick={() => handleShare(poem)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full hover:bg-[#F3F0EA] text-[#665E56] transition-colors border border-transparent hover:border-[#E8E4DC] shrink-0 cursor-pointer"
                        >
                          {copiedId === poem.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-green-600" />
                              <span className="text-xs font-serif text-green-600">
                                Copied!
                              </span>
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" />
                              <span className="text-xs font-serif">Share</span>
                            </>
                          )}
                        </button>
                      </div>
                    </motion.article>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </main>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center font-serif text-sm text-[#786F66]">
          Loading categories...
        </div>
      }
    >
      <CategoriesContent />
    </Suspense>
  );
}
