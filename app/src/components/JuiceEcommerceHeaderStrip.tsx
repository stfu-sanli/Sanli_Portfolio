// @ts-nocheck
"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Leaf,
  Zap,
  ShieldCheck,
  Sparkles,
  Droplet,
  ArrowRight,
  Menu,
  X,
  ShoppingBag,
  Plus,
  Minus,
  PhoneCall,
  Heart,
  Citrus,
  Brain,
  Cherry,
} from "lucide-react";

// Types for custom interactive flavors
interface Ingredient {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface Flavor {
  id: string;
  name: string;
  subName: string;
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  glowColor: string;
  filter: string;
  bgGradient: string;
  title: string;
  badge: string;
  description: string;
  highlights: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }[];
  ingredients: Ingredient[];
  stats: { value: string; label: string }[];
}

const FLAVORS: Flavor[] = [
  {
    id: "peach",
    name: "Peach Perfect",
    subName: "Natural Fruit Drink",
    color: "#fed4a4",
    textColor: "text-[#fed4a4]",
    bgColor: "bg-[#fed4a4]",
    borderColor: "border-[#fed4a4]",
    glowColor: "shadow-[#fed4a4]/20",
    filter: "hue-rotate(0deg) saturate(1.1)",
    bgGradient: "from-[#fed4a4]/5 via-black to-black",
    title: "Hydration",
    badge: "\u2737 NEW COLLECTION",
    description:
      "Infused with real fruit extracts and essential electrolytes to keep you refreshed, energized, and ready for anything.",
    highlights: [
      { icon: Leaf, label: "Natural", value: "Ingredients" },
      { icon: Zap, label: "Electrolytes", value: "Powered" },
      { icon: ShieldCheck, label: "No Artificial", value: "Nasties" },
    ],
    ingredients: [
      { title: "Real Fruit Extracts", desc: "Made with real peaches for a naturally delicious taste.", icon: Leaf },
      { title: "Essential Hydration", desc: "Electrolytes & minerals to support your daily hydration.", icon: Droplet },
      { title: "Better for You", desc: "No artificial colors, flavors, or preservatives.", icon: ShieldCheck },
    ],
    stats: [
      { value: "10", label: "Calories" },
      { value: "0g", label: "Sugar" },
      { value: "100%", label: "Taste" },
      { value: "100%", label: "Refreshment" },
    ],
  },
  {
    id: "lime",
    name: "Zesty Lime",
    subName: "Alkaline Mineral Infusion",
    color: "#c4f0a5",
    textColor: "text-[#c4f0a5]",
    bgColor: "bg-[#c4f0a5]",
    borderColor: "border-[#c4f0a5]",
    glowColor: "shadow-[#c4f0a5]/20",
    filter: "hue-rotate(110deg) saturate(1.4) brightness(1.1)",
    bgGradient: "from-[#c4f0a5]/5 via-black to-black",
    title: "Vibrancy",
    badge: "\u2737 SUMMER LIMITED",
    description:
      "Crisp key limes blended with deep sea minerals for an instant burst of clean alkaline hydration and natural metabolic support.",
    highlights: [
      { icon: Leaf, label: "Organic Key", value: "Limes" },
      { icon: Zap, label: "Alkaline", value: "pH Balanced" },
      { icon: ShieldCheck, label: "Sugar Free", value: "Formula" },
    ],
    ingredients: [
      { title: "Cold-Pressed Lime", desc: "Squeezed fresh from premium orchards for ultra-vibrant citrus zing.", icon: Citrus },
      { title: "Deep Sea Minerals", desc: "72 trace marine minerals to replenish critical cellular salts.", icon: Droplet },
      { title: "Immune Boost", desc: "Fully packed with pure Vitamin C antioxidant defenses.", icon: Heart },
    ],
    stats: [
      { value: "8", label: "Calories" },
      { value: "0g", label: "Sugar" },
      { value: "100%", label: "Electrolytes" },
      { value: "100%", label: "Zing" },
    ],
  },
  {
    id: "berry",
    name: "Wild Berry",
    subName: "Cognitive Focus Brew",
    color: "#d1b2ff",
    textColor: "text-[#d1b2ff]",
    bgColor: "bg-[#d1b2ff]",
    borderColor: "border-[#d1b2ff]",
    glowColor: "shadow-[#d1b2ff]/20",
    filter: "hue-rotate(240deg) saturate(1.3) brightness(0.9)",
    bgGradient: "from-[#d1b2ff]/5 via-black to-black",
    title: "Cognition",
    badge: "\u2737 EXPERIMENT LAB",
    description:
      "Infused with wild mountain berries, adaptogens, and premium electrolytes to elevate cognitive performance and accelerate post-workout recovery.",
    highlights: [
      { icon: Leaf, label: "Wild Harvested", value: "Berries" },
      { icon: Zap, label: "Brain Fuel", value: "Adaptogens" },
      { icon: ShieldCheck, label: "Active Cell", value: "Repair" },
    ],
    ingredients: [
      { title: "Anthocyanin Boost", desc: "High-potency wild blackberry and raspberry complex for vascular flow.", icon: Cherry },
      { title: "Lion's Mane & L-Theanine", desc: "Alpha-wave mental clarity compounds to support steady concentration.", icon: Brain },
      { title: "Cellular Recovery", desc: "Assists the body in reducing micro-inflammation naturally.", icon: Zap },
    ],
    stats: [
      { value: "12", label: "Calories" },
      { value: "0g", label: "Sugar" },
      { value: "98%", label: "Antioxidants" },
      { value: "100%", label: "Focus" },
    ],
  },
  {
    id: "grapefruit",
    name: "Ruby Grapefruit",
    subName: "Cellular Glow Water",
    color: "#feb4b5",
    textColor: "text-[#feb4b5]",
    bgColor: "bg-[#feb4b5]",
    borderColor: "border-[#feb4b5]",
    glowColor: "shadow-[#feb4b5]/20",
    filter: "hue-rotate(320deg) saturate(1.2) brightness(0.95)",
    bgGradient: "from-[#feb4b5]/5 via-black to-black",
    title: "Radiance",
    badge: "\u2737 GLOW SPECIALIST",
    description:
      "Sun-ripened ruby red grapefruit squeezed with beauty hydration salts, helping you preserve glowing skin and optimal metabolic wellness.",
    highlights: [
      { icon: Leaf, label: "Sun Squeezed", value: "Grapefruit" },
      { icon: Zap, label: "Beauty Core", value: "Collagen Salts" },
      { icon: ShieldCheck, label: "Calorie Clean", value: "Lightness" },
    ],
    ingredients: [
      { title: "Ruby Red Essence", desc: "Bitter-sweet premium grapefruit essential oils for clean digestion.", icon: Citrus },
      { title: "Hydration Bio-Salts", desc: "Replenishes moisture inside epidermal structures.", icon: Droplet },
      { title: "Zero Crash Energy", desc: "Clean energy pathway with B-complex vitamins for all-day stamina.", icon: Zap },
    ],
    stats: [
      { value: "11", label: "Calories" },
      { value: "0g", label: "Sugar" },
      { value: "100%", label: "Vitamin C" },
      { value: "100%", label: "Radiance" },
    ],
  },
];

export default function JuiceHeader({ className }: { className?: string }) {
  const [activeFlavor] = useState<Flavor>(FLAVORS[0]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [activeTab, setActiveTab] = useState("Home");
  const [showNotification, setShowNotification] = useState<string | null>(null);
  const [isVideoPlaying] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      if (isVideoPlaying) {
        videoRef.current.play().catch((err) => {
          console.log("Video auto-play blocked or interrupted:", err);
        });
      } else {
        videoRef.current.pause();
      }
    }
  }, [isVideoPlaying]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const triggerNotification = (message: string) => {
    setShowNotification(message);
    setTimeout(() => {
      setShowNotification(null);
    }, 3000);
  };

  const handleAddToCart = () => {
    setCartCount((prev) => prev + 1);
    triggerNotification("Successfully added 1x " + activeFlavor.name + " to Cart! \uD83D\uDED2");
  };

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Oswald:wght@400;500;600;700&display=swap"
        rel="stylesheet"
      />

      <div className={"relative min-h-screen bg-black text-white selection:bg-[#fed4a4] selection:text-black overflow-x-hidden " + (className || "")} style={{ fontFamily: "Inter, sans-serif" }}>
        {/* Background Radial Gradient that shifts color based on active flavor */}
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-1000 ease-in-out -z-10"
          style={{
            backgroundImage: "radial-gradient(circle 500px at 50% 50%, " + activeFlavor.color + "15, transparent)",
          }}
        />

        {/* Alert Banner / Custom Notification Toast */}
        <AnimatePresence>
          {showNotification && (
            <motion.div
              key="notification"
              initial={{ opacity: 0, y: -50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-[#131314] border border-white/10 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3"
            >
              <div className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: activeFlavor.color }} />
              <span className="text-sm font-medium text-white">{showNotification}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- HEADER NAVBAR --- */}
        <header
          className={
            "fixed top-0 left-0 w-full z-40 transition-all duration-300 " +
            (isScrolled ? "bg-black/85 backdrop-blur-md py-4 border-b border-white/5" : "bg-transparent py-6")
          }
        >
          <div className="max-w-[1680px] mx-auto px-8 lg:px-12 flex items-center justify-between">
            {/* Logo */}
            <motion.a
              href="#"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-2 px-4 py-2 bg-[#1a1a1e]/80 backdrop-blur-md border border-white/10 rounded-xl transition-all hover:bg-[#222226] text-white"
            >
              <div className="flex items-center justify-center text-white">
                <svg className="w-[18px] h-[18px] fill-current" viewBox="0 0 24 24">
                  <path d="M19 10h-6V3L5 14h6v7z" />
                </svg>
              </div>
              <span className="font-bold tracking-tight text-white" style={{ fontSize: "16px", lineHeight: "20px" }}>
                Strip
              </span>
            </motion.a>

            <div className="hidden md:block" />

            {/* Action Row */}
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="p-2.5 rounded-xl bg-[#1a1a1e]/80 border border-white/10 text-white hover:bg-[#222226] transition-colors"
                aria-label="Menu"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setContactOpen(true)}
                className="flex items-center justify-center px-5 py-2.5 rounded-xl bg-white text-black font-semibold transition-all shadow-md cursor-pointer hover:bg-white/95"
                style={{ fontSize: "16px" }}
              >
                Contact Us
              </motion.button>
            </div>
          </div>
        </header>

        {/* --- MOBILE DRAWER MENU --- */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <React.Fragment key="mobile-menu">
              <motion.div
                key="mobile-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              />
              <motion.div
                key="mobile-drawer"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring" as const, damping: 25, stiffness: 200 }}
                className="fixed top-0 right-0 w-80 h-full bg-[#0d0d0e] border-l border-white/5 z-50 p-6 flex flex-col justify-between shadow-2xl"
              >
                <div>
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center">
                        <svg className="w-[18px] h-[18px] text-black" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19 10h-6V3L5 14h6v7z" />
                        </svg>
                      </div>
                      <span className="text-xl font-bold tracking-tight text-white">strip</span>
                    </div>
                    <button
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-1.5 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 text-gray-400 hover:text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex flex-col gap-4">
                    {["Products", "Ingredients", "About Us", "Stories"].map((tab) => (
                      <button
                        key={tab}
                        onClick={() => {
                          setActiveTab(tab);
                          setMobileMenuOpen(false);
                          triggerNotification("Navigated to " + tab);
                        }}
                        className={
                          "text-left text-lg font-medium py-2 transition-colors " +
                          (activeTab === tab ? activeFlavor.textColor : "text-gray-400 hover:text-white")
                        }
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-white/5 pt-6 flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#171618] flex items-center justify-center border border-white/5">
                      <PhoneCall className="w-5 h-5 text-gray-400" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 font-mono uppercase">Call Support</p>
                      <p className="text-sm font-semibold text-white">+1 (800) 555-STRIP</p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setContactOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl text-black font-semibold text-sm hover:opacity-90 transition-all shadow-lg"
                    style={{ backgroundColor: activeFlavor.color }}
                  >
                    Contact Us
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>

        {/* --- MAIN HERO SECTION --- */}
        <main className="relative min-h-screen pt-32 pb-16 lg:py-0 lg:h-screen flex items-center justify-center z-10 overflow-hidden">
          {/* Full-Width Background Video */}
          <div className="absolute inset-0 w-full h-full pointer-events-none select-none -z-10 flex items-center justify-center">
            <video
              ref={videoRef}
              src="https://cdn.jiro.build/videos/header/Juice%20Video%20Header.mp4"
              loop
              muted
              playsInline
              style={{ filter: activeFlavor.filter }}
              className="w-full h-full object-cover transition-all duration-1000 ease-in-out mix-blend-screen opacity-90 scale-100 lg:scale-[1.05]"
            />
            <div
              className="absolute w-96 h-96 rounded-full blur-[140px] opacity-25 mix-blend-screen transition-all duration-1000 -z-20"
              style={{ backgroundColor: activeFlavor.color }}
            />
          </div>

          <div className="max-w-[1680px] mx-auto w-full px-8 lg:px-12 h-full flex items-center relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center w-full relative">
              {/* LEFT COLUMN */}
              <div className="col-span-1 lg:col-span-5 flex flex-col justify-center text-left order-2 lg:order-1 z-20">
                <h1
                  className="text-[2.6rem] sm:text-[3.8rem] lg:text-[67px] font-normal tracking-tight lg:leading-[80px] leading-[1.1] text-white uppercase max-w-3xl"
                  style={{ fontFamily: "Oswald, sans-serif", fontWeight: "normal" }}
                >
                  POWERFUL<br />
                  DRINKS.<br />
                  BUILT FOR<br />
                  EVERY<br />
                  ADVENTURE.
                </h1>
              </div>

              {/* MIDDLE SPACER */}
              <div className="col-span-1 lg:col-span-3 h-[220px] sm:h-[300px] lg:h-full relative flex items-end justify-center order-1 lg:order-2" />

              {/* RIGHT COLUMN */}
              <div className="col-span-1 lg:col-span-4 flex flex-col justify-center items-start lg:items-end text-left lg:text-right order-3 z-20 space-y-6">
                <h2 className="text-3xl lg:text-[32px] font-semibold tracking-tight text-white leading-[1.15]" style={{ fontFamily: "Oswald, sans-serif" }}>
                  Clean Ingredients.<br />
                  Real Results.
                </h2>

                <div className="flex flex-col gap-3.5 items-start lg:items-end">
                  {activeFlavor.ingredients.map((ingredient, idx) => {
                    const Icon = ingredient.icon;
                    return (
                      <motion.div
                        key={"ing-" + activeFlavor.id + "-" + idx}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4, delay: idx * 0.1 }}
                        className="flex items-center gap-4 bg-white/[0.03] backdrop-blur-md border border-white/10 hover:border-white/20 hover:bg-white/[0.05] rounded-[20px] p-[18px] transition-all duration-300 text-left"
                        style={{ width: "300px" }}
                      >
                        <div className="w-11 h-11 rounded-full border border-white/10 flex items-center justify-center shrink-0" style={{ color: activeFlavor.color }}>
                          <Icon className="w-[18px] h-[18px]" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-white leading-tight" style={{ fontSize: "18px" }}>
                            {ingredient.title}
                          </h4>
                          <p className="text-gray-400 mt-1" style={{ fontSize: "16px", lineHeight: "19px" }}>
                            {ingredient.desc}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Minimalist "Veo" footer text */}
            <div className="absolute bottom-6 right-8 z-30 select-none text-[11px] font-mono tracking-widest text-white/35 font-medium uppercase">
              Veo
            </div>
          </div>
        </main>

        {/* --- SIDE CART SLIDE-OVER (DRAWER) --- */}
        <AnimatePresence>
          {cartOpen && (
            <React.Fragment key="cart">
              <motion.div
                key="cart-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setCartOpen(false)}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
              />
              <motion.div
                key="cart-drawer"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring" as const, damping: 25, stiffness: 200 }}
                className="fixed top-0 right-0 w-full sm:w-[28rem] h-full bg-[#0d0d0e] border-l border-white/10 z-50 p-6 flex flex-col justify-between shadow-2xl text-white"
              >
                <div>
                  <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/5">
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5" style={{ color: activeFlavor.color }} />
                      <span className="text-lg font-bold">Your Cart ({cartCount} items)</span>
                    </div>
                    <button
                      onClick={() => setCartOpen(false)}
                      className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {cartCount === 0 ? (
                    <div className="text-center py-20 flex flex-col items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 text-gray-500">
                        <ShoppingBag className="w-8 h-8" />
                      </div>
                      <h3 className="font-semibold text-lg text-white mb-1">Your cart is empty</h3>
                      <p className="text-sm text-gray-500 max-w-xs mb-8">
                        Choose from our premium hydration collections and add some flavor to your wellness!
                      </p>
                      <button
                        onClick={() => {
                          setCartOpen(false);
                          handleAddToCart();
                        }}
                        className="px-6 py-2.5 rounded-full text-black font-semibold text-sm transition-all"
                        style={{ backgroundColor: activeFlavor.color }}
                      >
                        Quick Add {activeFlavor.name}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                      <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 flex gap-4">
                        <div className="w-16 h-16 rounded-xl bg-white/5 flex items-center justify-center overflow-hidden border border-white/10 relative">
                          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(" + activeFlavor.color + ", transparent)" }} />
                          <span className="text-2xl" role="img" aria-label="Peach juice">🍑</span>
                        </div>
                        <div className="flex-1 text-left">
                          <div className="flex justify-between">
                            <h4 className="font-bold text-white text-sm">{activeFlavor.name}</h4>
                            <span className="font-mono text-sm" style={{ color: activeFlavor.color }}>$2.99</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">{activeFlavor.subName}</p>

                          <div className="flex items-center justify-between mt-3">
                            <div className="flex items-center bg-white/5 rounded-lg border border-white/10">
                              <button
                                onClick={() => {
                                  setCartCount((prev) => Math.max(0, prev - 1));
                                  triggerNotification("Removed one item from cart \uD83D\uDED2");
                                }}
                                className="p-1 px-2.5 text-gray-400 hover:text-white"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-bold px-2 text-white">{cartCount}</span>
                              <button
                                onClick={() => {
                                  setCartCount((prev) => prev + 1);
                                  triggerNotification("Added one more item \uD83D\uDED2");
                                }}
                                className="p-1 px-2.5 text-gray-400 hover:text-white"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              onClick={() => {
                                setCartCount(0);
                                triggerNotification("Cleared Cart \uD83D\uDDD1\uFE0F");
                              }}
                              className="text-xs text-red-400 hover:text-red-300 hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="bg-[#fed4a4]/5 border border-[#fed4a4]/10 rounded-2xl p-4 text-xs text-gray-300 flex items-start gap-2.5">
                        <Sparkles className="w-[18px] h-[18px] text-[#fed4a4] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-white">🎉 Free Express Shipping unlocked!</p>
                          <p className="text-gray-400 mt-0.5">Your order qualifies for complimentary next-day delivery straight to your doorstep.</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {cartCount > 0 && (
                  <div className="border-t border-white/5 pt-6 flex flex-col gap-4">
                    <div className="space-y-2 text-sm text-gray-400">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="text-white font-mono">${(cartCount * 2.99).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Shipping</span>
                        <span className="text-green-400 font-mono">FREE</span>
                      </div>
                      <div className="flex justify-between border-t border-white/5 pt-2 text-base font-bold text-white">
                        <span>Total</span>
                        <span className="font-mono" style={{ color: activeFlavor.color }}>${(cartCount * 2.99).toFixed(2)}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setCartOpen(false);
                        setCartCount(0);
                        triggerNotification("Order placed successfully! Thank you for choosing Strip! \u26A1");
                      }}
                      className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-black font-bold text-sm transition-all shadow-lg cursor-pointer"
                      style={{
                        backgroundColor: activeFlavor.color,
                        boxShadow: "0 8px 24px -6px " + activeFlavor.color + "40",
                      }}
                    >
                      Proceed to Checkout
                      <ArrowRight className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                )}
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>

        {/* --- CONTACT US MODAL --- */}
        <AnimatePresence>
          {contactOpen && (
            <React.Fragment key="contact">
              <motion.div
                key="contact-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setContactOpen(false)}
                className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
              />
              <motion.div
                key="contact-modal"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="fixed z-50 max-w-md w-full bg-[#0d0d0e] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl text-white left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              >
                <div className="flex items-center justify-between mb-6 pb-2 border-b border-white/5">
                  <h3 className="text-xl font-bold">Get In Touch</h3>
                  <button
                    onClick={() => setContactOpen(false)}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form
                  onSubmit={(e: React.FormEvent) => {
                    e.preventDefault();
                    setContactOpen(false);
                    triggerNotification("Message sent successfully! Our team will contact you shortly. \uD83D\uDCE9");
                  }}
                  className="space-y-4 text-left"
                >
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-gray-500 mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Jane Doe"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#fed4a4] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-gray-500 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="jane@example.com"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#fed4a4] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-gray-500 mb-1.5">Your Message</label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Tell us about your hydration goals or request corporate wholesale samples..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#fed4a4] transition-colors resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-xl text-black font-bold text-sm hover:opacity-90 transition-all shadow-lg cursor-pointer mt-2"
                    style={{ backgroundColor: activeFlavor.color }}
                  >
                    Send Message
                    <ArrowRight className="w-[18px] h-[18px]" />
                  </button>
                </form>
              </motion.div>
            </React.Fragment>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
