'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, type Variants } from 'framer-motion';
import {
  ArrowRight,
  Feather,
  Mail,
  Check,
} from 'lucide-react';

interface FooterProps {
  isCollapsed?: boolean;
  insideSidebarWrapper?: boolean;
}

const containerVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      staggerChildren: 0.07,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: 'easeOut' },
  },
};

export function Footer({
  isCollapsed = true,
  insideSidebarWrapper = false,
}: FooterProps) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer
      className={`bg-[#F3EFEA] border-t border-[#E3D9CC] text-[#2C2A29] pt-12 sm:pt-16 pb-8 sm:pb-12 transition-all duration-300 ease-in-out relative z-10 ${
        insideSidebarWrapper
          ? ''
          : isCollapsed
          ? 'lg:pl-20'
          : 'lg:pl-72'
      }`}
    >
      <motion.div
        className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-10"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
      >
        {/* Top Section: Brand & Newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 pb-12 sm:pb-14 border-b border-[#E3D9CC]/80 items-start">
          {/* Brand Info */}
          <motion.div variants={itemVariants} className="lg:col-span-5 space-y-4">
            <Link
              href="/"
              className="font-serif text-2xl sm:text-3xl font-medium tracking-wide inline-flex items-center gap-2.5 text-[#1F1E1D] group"
            >
              <Feather className="w-5 h-5 sm:w-6 sm:h-6 stroke-[1.5] text-[#8C3A32] group-hover:-rotate-12 transition-transform duration-300" />
              <span>Stanza.</span>
            </Link>

            <p className="text-xs sm:text-sm text-[#5A5654] leading-relaxed max-w-sm">
              A quiet digital sanctuary for contemporary poetry, verse
              preservation, and thoughtful writing. Free from feeds and noise.
            </p>

            {/* Social Icons & Email */}
            <div className="pt-2 flex items-center gap-2.5 text-[#6E6966]">
              <motion.a
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                href="https://instagram.com/itspoetrystream"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-full border border-[#E3D9CC] hover:border-[#2C2A29] hover:text-[#2C2A29] bg-[#FAF8F5]/70 transition-colors"
                aria-label="Instagram"
              >
                <svg
                  className="w-4 h-4 fill-current"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </motion.a>

              <motion.a
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                href="https://twitter.com"
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-full border border-[#E3D9CC] hover:border-[#2C2A29] hover:text-[#2C2A29] bg-[#FAF8F5]/70 transition-colors"
                aria-label="Twitter"
              >
                <svg
                  className="w-4 h-4 fill-current"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </motion.a>

              <motion.a
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-full border border-[#E3D9CC] hover:border-[#2C2A29] hover:text-[#2C2A29] bg-[#FAF8F5]/70 transition-colors"
                aria-label="GitHub"
              >
                <svg
                  className="w-4 h-4 fill-current"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
              </motion.a>

              <motion.a
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                href="mailto:contact@stanza.verse"
                className="p-2.5 rounded-full border border-[#E3D9CC] hover:border-[#2C2A29] hover:text-[#2C2A29] bg-[#FAF8F5]/70 transition-colors"
                aria-label="Email"
              >
                <Mail className="w-4 h-4 stroke-[1.75]" />
              </motion.a>
            </div>
          </motion.div>

          {/* Newsletter Box */}
          <motion.div
            variants={itemVariants}
            className="lg:col-span-7 bg-[#FAF8F5] p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-[#E3D9CC]/90 shadow-xs flex flex-col justify-between"
          >
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-medium text-[#1F1E1D] mb-1">
                The Weekly Verse
              </h3>
              <p className="text-xs sm:text-sm text-[#5A5654] mb-4">
                Curated stanzas, essay features, and new chapbook releases
                delivered to your inbox every Sunday.
              </p>
            </div>

            {subscribed ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F2EFE9] border border-[#DFD5C5] text-xs sm:text-sm text-[#2C2A29]">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  You are subscribed to The Weekly Verse.
                </span>
                <button
                  type="button"
                  onClick={() => setSubscribed(false)}
                  className="text-xs font-serif italic text-[#8C3A32] hover:underline cursor-pointer"
                >
                  Add another
                </button>
              </div>
            ) : (
              <form
                className="flex flex-col sm:flex-row gap-2.5 mt-1"
                onSubmit={handleSubscribe}
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address..."
                  className="flex-1 bg-white border border-[#E3D9CC] text-xs sm:text-sm px-4 py-3 rounded-full text-[#2C2A29] placeholder-[#7C7775] focus:outline-none focus:ring-1 focus:ring-[#2C2A29] min-h-[44px]"
                  required
                />
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#2C2A29] text-[#FAF8F5] text-xs sm:text-sm font-medium hover:bg-[#3D3732] transition-colors shrink-0 shadow-xs min-h-[44px] cursor-pointer"
                >
                  <span>Subscribe</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </motion.button>
              </form>
            )}
          </motion.div>
        </div>

        {/* Balanced 3-Column Navigation Links Grid */}
        <motion.div
          variants={itemVariants}
          className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-10 py-10 sm:py-12 border-b border-[#E3D9CC]/80 text-xs sm:text-sm"
        >
          <div>
            <h4 className="font-serif font-medium text-sm sm:text-base text-[#1F1E1D] mb-3.5">
              Explore
            </h4>
            <ul className="space-y-2 text-[#5A5654]">
              <li>
                <Link
                  href="/feed"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Daily Poem Feed
                </Link>
              </li>
              <li>
                <Link
                  href="/categories"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Themes &amp; Collections
                </Link>
              </li>
              <li>
                <Link
                  href="/"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Thinking Room Sanctuary
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif font-medium text-sm sm:text-base text-[#1F1E1D] mb-3.5">
              Writers
            </h4>
            <ul className="space-y-2 text-[#5A5654]">
              <li>
                <Link
                  href="/share"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Share Stanza &amp; Thoughts
                </Link>
              </li>
              <li>
                <Link
                  href="/categories"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Anthology Categories
                </Link>
              </li>
              <li>
                <Link
                  href="/feed"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Community Feed
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif font-medium text-sm sm:text-base text-[#1F1E1D] mb-3.5">
              Platform
            </h4>
            <ul className="space-y-2 text-[#5A5654]">
              <li>
                <Link
                  href="/"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  About Stanza
                </Link>
              </li>
              <li>
                <Link
                  href="/feed"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Live Stream
                </Link>
              </li>
              <li>
                <a
                  href="/sitemap.xml"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Sitemap
                </a>
              </li>
              <li>
                <a
                  href="mailto:contact@stanza.verse"
                  className="hover:text-[#2C2A29] hover:translate-x-0.5 transition-all py-0.5 inline-block"
                >
                  Contact Editorial
                </a>
              </li>
            </ul>
          </div>
        </motion.div>

        {/* Bottom Bar */}
        <motion.div
          variants={itemVariants}
          className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between text-[11px] sm:text-xs text-[#7C7775] gap-3 text-center sm:text-left"
        >
          <p>&copy; {new Date().getFullYear()} Stanza Inc. All rights reserved.</p>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>All systems operational</span>
          </div>
        </motion.div>
      </motion.div>
    </footer>
  );
}