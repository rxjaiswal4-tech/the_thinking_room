"use client";

import React, { useState } from "react";
import { Navigation } from "../components/Navigation";
import {Footer} from "../components/Footer";

export default function FeedLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  // Default to true to match Navigation's initial collapsed state
  const [isCollapsed, setIsCollapsed] = useState(true);

  return (
    <div className="min-h-screen bg-[#F7F5F1] text-[#2C2723] selection:bg-[#8C3A32]/15 selection:text-[#2C2723]">
      {/* Sidebar & Fixed Top Navigation */}
      <Navigation
        onCollapseChange={(collapsed) => setIsCollapsed(collapsed)}
      />

      {/* Main Content Area */}
      <div
        className={`w-full min-h-screen transition-all duration-300 ease-in-out ${
          isCollapsed ? "lg:pl-20" : "lg:pl-72"
        }`}
      >
        <main className="w-full max-w-[1120px] mx-auto px-4 sm:px-8 lg:px-12 pt-10 lg:pt-14 pb-24">
        
          {children}
           
        </main>
      </div>
    </div>
  );
}