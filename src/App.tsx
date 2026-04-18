/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, createContext, useContext, useMemo } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react";
import { Clock, ArrowLeft, ExternalLink, ChevronRight, ChevronLeft, Eye, Upload, Trash2, Plus, MoreHorizontal } from "lucide-react";
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams, useLocation } from "react-router-dom";

// --- Cursor Context ---
type CursorType = 'default' | 'text' | 'button' | 'magnetic' | 'tag';
interface CursorContextType {
  type: CursorType;
  setType: (type: CursorType) => void;
  setElementRect: (rect: DOMRect | null) => void;
}
const CursorContext = createContext<CursorContextType | null>(null);

const useCursor = () => {
  const context = useContext(CursorContext);
  if (!context) throw new Error("useCursor must be used within a CursorProvider");
  return context;
};

// --- Custom Cursor Component ---
const CustomCursor = () => {
  const { type } = useCursor();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const [isIdle, setIsIdle] = useState(false);
  const idleTimer = useRef<NodeJS.Timeout>(null);

  // Highly reactive springs for the inner dot (near-instant follow)
  const springConfig = { damping: 40, stiffness: 1000, mass: 0.1 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  // Responsive yet silky springs for the outer ring
  const outerSpringConfig = { damping: 35, stiffness: 600, mass: 0.2 };
  const outerX = useSpring(mouseX, outerSpringConfig);
  const outerY = useSpring(mouseY, outerSpringConfig);

  const [isVisible, setIsVisible] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener('resize', checkMobile);

    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setIsVisible(true);
      setIsIdle(false);
      
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => setIsIdle(true), 2000);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', checkMobile);
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [mouseX, mouseY]);

  if (isMobile) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999]">
      {/* Ambient Trail */}
      {[0.1, 0.2, 0.3].map((delay, i) => (
        <motion.div
           key={i}
           className="fixed w-1.5 h-1.5 bg-blue-500/10 rounded-full blur-[2px]"
           style={{ x: mouseX, y: mouseY, translateX: '-50%', translateY: '-50%' }}
           transition={{ type: "spring", damping: 20 + i * 5, stiffness: 150 - i * 20, mass: 0.5 }}
           animate={{
             opacity: isVisible && !isIdle ? 0.3 / (i + 1) : 0,
             scale: isIdle ? 0 : 1
           }}
        />
      ))}

      {/* Inner Dot */}
      <motion.div
        className="fixed w-3 h-3 bg-white rounded-full z-[100] shadow-[0_0_15px_rgba(255,255,255,0.8)]"
        style={{ x: smoothX, y: smoothY, translateX: '-50%', translateY: '-50%' }}
        animate={{
          scale: type === 'text' ? 0 : isIdle ? [1, 1.2, 1] : 1,
          opacity: isVisible ? 1 : 0
        }}
        transition={isIdle ? { duration: 2, repeat: Infinity } : { duration: 0.2 }}
      />

      {/* Outer Ring / Glass Interaction Layer */}
      <motion.div
        className="fixed rounded-full border border-white/20 backdrop-blur-[6px] backdrop-saturate-[1.5] z-[99]"
        style={{ 
          x: outerX, 
          y: outerY, 
          translateX: '-50%', 
          translateY: '-50%',
          boxShadow: type === 'text' ? '0 0 40px rgba(167, 139, 250, 0.2)' : 'none'
        }}
        animate={{
          width: type === 'default' ? 32 : type === 'magnetic' ? 68 : type === 'text' ? 140 : type === 'button' ? 84 : 52,
          height: type === 'default' ? 32 : type === 'magnetic' ? 68 : type === 'text' ? 140 : type === 'button' ? 44 : 52,
          borderRadius: type === 'button' ? '12px' : '50%',
          backgroundColor: type === 'text' ? 'rgba(167, 139, 250, 0.1)' : 'rgba(255, 255, 255, 0.03)',
          mixBlendMode: type === 'text' ? 'screen' : 'normal',
          opacity: isVisible ? 1 : 0,
          scale: isIdle ? [1, 1.08, 1] : 1,
        }}
        transition={{
          scale: isIdle ? { repeat: Infinity, duration: 3, ease: "easeInOut" } : { duration: 0.3 },
          type: "spring", stiffness: 200, damping: 25
        }}
      >
        {/* Cinematic Ripple for tags */}
        {type === 'tag' && (
          <motion.div
            className="absolute inset-0 rounded-full border border-white/40"
            initial={{ scale: 0.8, opacity: 1 }}
            animate={{ scale: 2, opacity: 0 }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        )}
        
        {/* Glow Shimmer for Text variant */}
        {type === 'text' && (
          <motion.div 
            className="absolute inset-0 bg-gradient-to-tr from-purple-500/10 via-blue-500/10 to-pink-500/10 rounded-full blur-2xl"
            animate={{ rotate: 360, scale: [1, 1.1, 1] }}
            transition={{ rotate: { duration: 8, repeat: Infinity, ease: "linear" }, scale: { duration: 4, repeat: Infinity } }}
          />
        )}
      </motion.div>
    </div>
  );
};

// --- Magnetic Component ---
const Magnetic = ({ children, strength = 0.3, type = 'magnetic' as CursorType }: { children: React.ReactNode, strength?: number, type?: CursorType }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { setType } = useCursor();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springConfig = { damping: 15, stiffness: 150 };
  const smoothX = useSpring(x, springConfig);
  const smoothY = useSpring(y, springConfig);

  const handlePointerMove = (e: React.PointerEvent) => {
    const { clientX, clientY } = e;
    const { left, top, width, height } = ref.current!.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const distanceX = clientX - centerX;
    const distanceY = clientY - centerY;
    
    x.set(distanceX * strength);
    y.set(distanceY * strength);
  };

  const handlePointerLeave = () => {
    x.set(0);
    y.set(0);
    setType('default');
  };

  return (
    <motion.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerEnter={() => setType(type)}
      style={{ x: smoothX, y: smoothY }}
      className="inline-block"
    >
      {children}
    </motion.div>
  );
};

const FLOATING_TAGS = [
  { name: "python", pos: "top-[10%] left-[15%]", delay: 0 },
  { name: "vibe coding", pos: "top-[15%] right-[15%]", delay: 1 },
  { name: "pixso", pos: "bottom-[15%] left-[10%]", delay: 2 },
  { name: "深度学习", pos: "bottom-[10%] right-[10%]", delay: 3 },
];

const TAGS = ["医工融合", "AI Agent探索者", "产品经理"];

const CANVAS_ITEMS = [
  {
    title: "医工融合技术 | 智能医学工程",
    skills: "深度学习框架/PyTorch/MMEdit、U-Net/Transformer/CNN、CT影像处理、DICOM格式转换、3D切片处理",
    results: "• 虚拟平扫模型SSIM83%/PSNR24.1 • Gradio封装可视化Demo • 精通机器视觉/数字图像处理"
  },
  {
    title: "AI Agent & AIGC落地",
    skills: "NotebookLM/Gemini/Claude code、Stable Diffusion、AIGC内容生产、AI编程/竞品分析、需求分析",
    results: "• 0预算搭建AIGC普法内容管线 • SD设计IP迭代27版定稿 • AI工具落地产品全流程"
  },
  {
    title: "数据分析 & 可视化",
    skills: "Python全栈、网络爬虫、Pyecharts、3D地球仪可视化、数据挖掘/清洗、信息可视化",
    results: "• 3D地球仪+多维图表联动可视化平台 • 蓝桥杯项目实战 全国选拔赛二等奖 • 信息可视化赛道 江西省三等奖"
  },
  {
    title: "产品设计 & 实操落地",
    skills: "Figma/Pixso/墨刀、UI/原型设计、需求拆解、SOP搭建、项目统筹",
    results: "• 非遗APP UI设计 省科技作品二等奖 • 计算机设计大赛 江西省三等奖 • 建立AIGC内容产出标准化SOP"
  }
];

interface Experience {
  time: string;
  org: string;
  role: string;
  details: string[];
  image?: string;
  align: "left" | "right";
}

const EXPERIENCES: Experience[] = [
  {
    time: "2021.09-2025.07",
    org: "赣南医科大学",
    role: "智能医学工程（本科）",
    details: [
      "核心课程：深度学习、机器视觉、自然语言处理、数据分析与挖掘、数字图像处理",
      "专业综合排名20%，获评校级优秀毕业生",
    ],
    image: "https://i.imgur.com/MdT28m4.jpeg",
    align: "left",
  },
  {
    time: "2021.09-2025.06",
    org: "班级班委",
    role: "文体委员",
    details: [
      "组织12场校园文体活动，覆盖800+人次，获「校级优秀文体活动」表彰",
      "负责班级文艺节目编排与运动会统筹，提升班级凝聚力",
    ],
    image: "https://i.imgur.com/UNgkM7E.jpeg",
    align: "right",
  },
  {
    time: "2021.09-2022.07",
    org: "校学生会",
    role: "办公室干事",
    details: [
      "统筹15场校级会议的会务与物资管理，保障活动零失误",
      "整理学生会档案与财务报表，优化办公流程效率30%",
    ],
    image: "https://i.imgur.com/P3emaAu.jpeg",
    align: "left",
  },
  {
    time: "2022.09 - 2023.09",
    org: "大学生艺术团舞队",
    role: "副队长",
    details: [
      "编排6支舞蹈，参与校级演出8场，获「校园文化艺术节二等奖」",
      "优化招新策略及社群运营方案，提升成员质量与积极性",
    ],
    image: "https://i.imgur.com/9Bc2qd1.jpeg",
    align: "right",
  },
  {
    time: "2025.04 - 2025.06",
    org: "广东诚公律师事务所",
    role: "运营实习生",
    details: [
      "独立设计AIGC驱动普法内容生产方案，0预算搭建全流程内容管线",
      "用Stable Diffusion设计动态卡通讲解员IP，迭代27版定稿",
      "拆解复杂案件为场景化脚本，匹配动态可视化呈现",
      "建立标准化内容产出SOP，完成从选题到后期的全流程闭环",
    ],
    image: "https://i.imgur.com/ruKiyJG.jpeg",
    align: "left",
  },
];

const ExperienceCard = ({ exp }: { exp: Experience }) => (
  <motion.div
    initial={{ opacity: 0, x: exp.align === "left" ? -30 : 30 }}
    whileInView={{ opacity: 1, x: 0 }}
    viewport={{ once: true, margin: "-50px" }}
    transition={{ duration: 0.8, ease: "easeOut" }}
    whileHover={{ scale: 1.02, translateY: -2 }}
    className="glass-card glass-card-hover p-6 rounded-[24px] flex flex-col gap-2 relative w-[320px]"
  >
    <div className="text-linear-purple font-bold text-base tracking-tight text-gradient-purple">
      {exp.time}
    </div>
    
    <div className="space-y-0.5">
      <h3 className="text-xl font-bold text-white leading-tight">{exp.org}</h3>
      <p className="text-base font-medium text-white/40">{exp.role}</p>
    </div>

    <ul className="space-y-1 mt-1">
      {exp.details.map((detail, i) => (
        <li key={i} className="text-sm text-white/70 leading-relaxed flex gap-2">
          <span className="text-white/20">•</span>
          <span>{detail}</span>
        </li>
      ))}
    </ul>
  </motion.div>
);

const ExperienceImage = ({ exp }: { exp: Experience }) => (
  <motion.div
    initial={{ opacity: 0, x: exp.align === "left" ? 30 : -30 }}
    whileInView={{ opacity: 1, x: 0 }}
    viewport={{ once: true, margin: "-50px" }}
    transition={{ duration: 0.8, ease: "easeOut" }}
    className="w-[256px] h-[176px] rounded-[24px] overflow-hidden shadow-2xl border border-white/10 bg-white/5 backdrop-blur-md"
  >
    <img 
      src={exp.image} 
      alt={exp.org} 
      className="w-full h-full object-cover opacity-60 hover:opacity-100 hover:scale-105 transition-all duration-500"
      referrerPolicy="no-referrer"
    />
  </motion.div>
);

// --- New Components for Multi-level Navigation ---

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const handleScroll = (id: string) => {
    if (location.pathname !== "/") {
      navigate("/", { state: { scrollTo: id } });
    } else {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <nav className="fixed top-0 left-0 right-0 h-20 flex items-center px-12 z-50">
      <div className="flex-1">
        <Magnetic strength={0.2}>
          <Link to="/" className="text-xl font-bold tracking-tighter text-white">SJ.PORTFOLIO</Link>
        </Magnetic>
      </div>
      <div className="flex items-center gap-8 text-white/70 text-sm font-medium bg-white/[0.03] backdrop-blur-xl px-8 py-2.5 rounded-full border border-white/10 shadow-2xl">
        <Magnetic strength={0.1}><button onClick={() => handleScroll("experience")} className="hover:text-white transition-colors cursor-pointer">个人经历</button></Magnetic>
        <Magnetic strength={0.1}><button onClick={() => handleScroll("projects")} className="hover:text-white transition-colors cursor-pointer">项目经历</button></Magnetic>
        <Magnetic strength={0.1}><button onClick={() => handleScroll("canvas")} className="hover:text-white transition-colors cursor-pointer">能力画布</button></Magnetic>
      </div>
      <div className="flex-1 flex justify-end">
        <Magnetic strength={0.3}>
          <a href="mailto:stella999ssr@gmail.com" className="text-sm font-medium text-white/50 hover:text-white transition-colors">Contact</a>
        </Magnetic>
      </div>
    </nav>
  );
};

const PremiumBackground = () => {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
      setIsHovering(true);
    };

    const handleMouseLeave = () => setIsHovering(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  // Parallax calculations
  const parallaxX = (mousePos.x - window.innerWidth / 2) * -0.05;
  const parallaxY = (mousePos.y - window.innerHeight / 2) * -0.05;

  return (
    <>
      <motion.div 
        className="absolute inset-0 pointer-events-none"
        style={{ x: parallaxX, y: parallaxY }}
      >
        {/* Subtle Purple Halos */}
        <div className="absolute top-[10%] left-[20%] w-[400px] h-[400px] rounded-full bg-purple-500/5 blur-[100px] animate-pulse" />
        <div className="absolute bottom-[10%] right-[20%] w-[500px] h-[500px] rounded-full bg-purple-600/5 blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-[40%] right-[10%] w-[350px] h-[350px] rounded-full bg-indigo-500/5 blur-[80px] animate-pulse" style={{ animationDelay: '2s' }} />
      </motion.div>
    </>
  );
};

const VideoBackground = () => (
  <div className="absolute inset-0 z-[-1] overflow-hidden pointer-events-none">
    <video
      autoPlay
      loop
      muted
      playsInline
      className="absolute min-w-full min-h-full top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 object-cover opacity-80"
    >
      <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260328_105406_16f4600d-7a92-4292-b96e-b19156c7830a.mp4" type="video/mp4" />
    </video>
    <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
  </div>
);

const BackgroundDecorations = () => (
  <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
    <VideoBackground />
    {/* Base Layer */}
    <PremiumBackground />
    
    {/* Grid Background */}
    <div className="absolute inset-0 linear-grid opacity-10" />
    
    {/* Atmospheric Blobs */}
    <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] glow-purple opacity-20 blur-[120px]" />
    <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] glow-blue opacity-10 blur-[120px]" />
    
    {/* Subtle Fog */}
    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-purple-500/[0.02] to-transparent" />
  </div>
);

const Home = () => {
  const { setType } = useCursor();
  const navigate = useNavigate();
  const [tagIndex, setTagIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const location = useLocation();

  const PROJECTS = [
    { 
      id: "1", 
      title: "“脐”迹——基于 Pyecharts 全球生育情况可视化", 
      time: "2023.01 - 2023.06", 
      tag: "Data Visualization",
      icon: "https://picsum.photos/seed/data/200/200"
    },
    { 
      id: "2", 
      title: "基于 u-net 和 transformer 生成虚拟平扫图像系统", 
      time: "2025.02 - 2025.06", 
      tag: "Deep Learning",
      icon: "https://picsum.photos/seed/medical/200/200"
    },
  ];

  useEffect(() => {
    if (location.state?.scrollTo) {
      const el = document.getElementById(location.state.scrollTo);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 100);
    }
  }, [location]);

  useEffect(() => {
    const currentTag = TAGS[tagIndex];
    const speed = isDeleting ? 50 : 150;
    const timeout = setTimeout(() => {
      if (!isDeleting && displayText === currentTag) {
        setTimeout(() => setIsDeleting(true), 3000);
      } else if (isDeleting && displayText === "") {
        setIsDeleting(false);
        setTagIndex((prev) => (prev + 1) % TAGS.length);
      } else {
        setDisplayText((prev) =>
          isDeleting ? prev.slice(0, -1) : currentTag.slice(0, prev.length + 1)
        );
      }
    }, speed);
    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, tagIndex]);

  return (
    <div className="relative">
      <section className="relative pt-56 pb-32 flex flex-col items-center z-10">
        {FLOATING_TAGS.map((tag, i) => (
          <motion.div
            key={tag.name}
            className={`absolute ${tag.pos} floating-tag cursor-none transition-all duration-300 hover:bg-white/10 hover:border-white/30`}
            animate={{ y: [0, -12, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 6 + i, repeat: Infinity, ease: "easeInOut", delay: tag.delay }}
            onMouseEnter={() => setType('tag')}
            onMouseLeave={() => setType('default')}
            whileHover={{ scale: 1.1 }}
          >
            <span className="text-xs tracking-widest uppercase font-bold text-white/50">{tag.name}</span>
          </motion.div>
        ))}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2 }} className="text-center max-w-4xl px-6">
          <h1 
            onMouseEnter={() => setType('text')}
            onMouseLeave={() => setType('default')}
            className="text-[84px] font-extrabold text-gradient-linear mb-8 tracking-tighter leading-[0.9] reflection-shimmer"
          >
            Know about me
          </h1>
          <div className="flex items-center justify-center gap-4 text-white/60 text-[24px] font-medium mb-16">
            <span className="tracking-tight">施佳佳 |</span>
            <span className="text-white relative inline-block min-w-[160px] text-left font-mono">
              {displayText}<span className="cursor" />
            </span>
          </div>
          
          <Magnetic type="button" strength={0.4}>
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                const el = document.getElementById("experience");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              className="bg-white text-black px-10 py-5 rounded-full font-bold text-sm tracking-widest uppercase transition-all shadow-2xl shadow-white/10 button-shimmer"
            >
              Explore My Work
            </motion.button>
          </Magnetic>
        </motion.div>
      </section>

      <section id="experience" className="relative pt-20 pb-24 px-6 z-10 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1 }}
          className="w-full max-w-[65%] h-[90vh] glass-card rounded-[40px] relative overflow-hidden flex flex-col"
        >
          {/* Sticky Header */}
          <div className="sticky top-0 z-30 bg-white/[0.02] backdrop-blur-2xl py-6 px-16 border-b border-white/5 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="text-left">
              <h2 
                onMouseEnter={() => setType('text')}
                onMouseLeave={() => setType('default')}
                className="text-[32px] font-bold text-white tracking-tight leading-none mb-2 reflection-shimmer"
              >
                The Practitioner <span className="text-white/20 font-light">实践者</span>
              </h2>
              <p className="text-white/40 text-xs font-medium italic">
                Exploring the intersection of medicine and engineering.
              </p>
            </div>
            <div className="flex gap-4 text-[9px] font-bold tracking-[0.3em] uppercase text-white/20 font-mono">
              <span>Scroll to explore</span>
              <span className="animate-pulse">↓</span>
            </div>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-16 pt-8">
            <div className="relative w-full">
              <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-white/10 -translate-x-1/2 z-10" />
              <div className="flex flex-col gap-y-12">
                {EXPERIENCES.map((exp, index) => (
                  <div key={index} className="w-full grid grid-cols-2 relative min-h-[240px]">
                    <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-2 h-2 bg-white/30 rounded-full z-20 shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
                    <div className={`flex items-center ${exp.align === "left" ? "justify-end pr-12" : "justify-center"}`}>
                      {exp.align === "left" ? <ExperienceCard exp={exp} /> : <ExperienceImage exp={exp} />}
                    </div>
                    <div className={`flex items-center ${exp.align === "right" ? "justify-start pl-12" : "justify-center"}`}>
                      {exp.align === "right" ? <ExperienceCard exp={exp} /> : <ExperienceImage exp={exp} />}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Projects Section - Integrated into Home */}
      <section id="projects" className="relative py-20 px-6 z-10 flex flex-col items-center">
        <div className="w-full max-w-5xl">
          {/* Header Section from Image Style */}
          <header className="mb-12 relative pl-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-[1px] bg-white/20" />
              <span className="text-[10px] font-bold tracking-[0.4em] uppercase text-white/30 font-mono">
                PROJECTS
              </span>
            </div>
            <h2 className="text-[52px] font-medium text-white tracking-tight leading-none mb-4">
              Selected <span className="font-serif italic text-white/90">projects</span>
            </h2>
            <div className="flex justify-between items-end gap-10">
              <p className="text-white/40 text-sm max-w-md italic font-medium">
                Researching on engineering, deep learning, and data visualization.
              </p>
              <div className="hidden md:block h-[1px] flex-1 mb-2.5 bg-white/5" />
              <Magnetic strength={0.2}>
                <button 
                  onClick={() => navigate("/#projects")}
                  className="flex items-center gap-2 text-[10px] font-bold tracking-widest uppercase text-white/40 hover:text-white transition-colors group whitespace-nowrap"
                >
                  View full archive 
                  <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center group-hover:border-white/30 transition-all">
                    <ArrowLeft className="w-3 h-3 rotate-180" />
                  </div>
                </button>
              </Magnetic>
            </div>
          </header>

          {/* List Layout - Journal Style */}
          <div className="space-y-3">
            {PROJECTS.map((project) => (
              <Link to={`/projects/${project.id}`} key={project.id} className="block group">
                <Magnetic strength={0.03}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    className="glass-card rounded-full p-3 flex items-center gap-6 group-hover:bg-white/[0.06] group-hover:border-white/20 transition-all duration-500 overflow-hidden"
                  >
                    {/* Circular Image Icon */}
                    <div className="w-12 h-12 rounded-full overflow-hidden border border-white/10 flex-shrink-0 group-hover:scale-110 transition-transform duration-500">
                      <img 
                        src={project.icon} 
                        alt={project.title} 
                        className="w-full h-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-700" 
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Title Section */}
                    <div className="flex-1 min-w-0">
                      <h3 
                        onMouseEnter={() => setType('text')}
                        onMouseLeave={() => setType('default')}
                        className="text-lg font-bold text-white/80 group-hover:text-white truncate tracking-tight transition-colors"
                      >
                        {project.title}
                      </h3>
                    </div>

                    {/* Meta Section */}
                    <div className="flex items-center gap-6 px-4 text-white/20 font-mono text-[9px] tracking-widest uppercase">
                      <span className="hidden md:block group-hover:text-white/40 transition-colors uppercase">{project.tag}</span>
                      <span className="hidden md:block w-1.5 h-1.5 bg-white/10 rounded-full" />
                      <span className="group-hover:text-white/60 transition-colors whitespace-nowrap uppercase">{project.time}</span>
                    </div>

                    {/* Arrow Action */}
                    <div className="w-10 h-10 rounded-full border border-white/5 backdrop-blur-md flex items-center justify-center text-white/20 group-hover:border-white/30 group-hover:text-white group-hover:bg-white/5 transition-all mr-1">
                      <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                    </div>
                  </motion.div>
                </Magnetic>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="canvas" className="py-24 px-6 z-10 flex flex-col items-center min-h-screen">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1 }}
          className="w-full max-w-[95%] md:max-w-[80%] py-20 px-8 flex flex-col items-center"
        >
          {/* Header Section */}
          <div className="w-full flex flex-col md:flex-row md:items-end justify-between mb-24 gap-8">
            <div className="text-left">
              <h2 
                onMouseEnter={() => setType('text')}
                onMouseLeave={() => setType('default')}
                className="text-[56px] font-bold text-white tracking-tight leading-none mb-4 reflection-shimmer"
              >
                Ability Canvas <span className="text-white/20 font-light">能力画布</span>
              </h2>
              <p className="text-white/40 text-lg font-medium italic">
                A multi-dimensional view of my technical and creative skills.
              </p>
            </div>
            <div className="hidden md:block h-[1px] flex-1 mx-12 bg-white/5" />
            <div className="text-[10px] font-bold tracking-[0.4em] uppercase text-gradient-purple font-mono">
              Skill Matrix v2.0
            </div>
          </div>

          {/* Domino Stack Layout */}
          <div className="relative w-full max-w-[650px] h-[550px] flex flex-col items-center mt-10">
            {CANVAS_ITEMS.map((item, index) => {
              return (
                <motion.div
                  key={index}
                  initial={{ y: 100, opacity: 0, scale: 0.9 }}
                  whileInView={{ 
                    y: index * 70, 
                    opacity: 1, 
                    scale: 1 - (CANVAS_ITEMS.length - 1 - index) * 0.02,
                    zIndex: index 
                  }}
                  viewport={{ once: true }}
                  transition={{ 
                    delay: index * 0.1, 
                    duration: 0.8,
                    type: "spring",
                    stiffness: 100
                  }}
                  whileHover={{ 
                    y: index * 70 - 30, 
                    zIndex: 50, 
                    scale: 1.02,
                    transition: { duration: 0.2 }
                  }}
                  style={{
                    position: 'absolute',
                    top: 0,
                    width: '100%',
                  }}
                  className="glass-card glass-card-hover p-10 rounded-[32px] flex flex-col gap-6 cursor-pointer group"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[22px] font-bold text-white group-hover:text-gradient-purple transition-all">
                      {item.title}
                    </h3>
                    <span className="text-[14px] font-mono font-bold text-white/10">
                      0{index + 1}
                    </span>
                  </div>
                  
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-[10px] uppercase tracking-[0.3em] text-white/30 font-bold mb-3">Core Skills</h4>
                      <p className="text-[15px] text-white/70 leading-relaxed font-medium">
                        {item.skills}
                      </p>
                    </div>
                    
                    <div className="h-[1px] w-full bg-white/5" />
                    
                    <div>
                      <h4 className="text-[10px] uppercase tracking-[0.3em] text-white/30 font-bold mb-3">Key Results</h4>
                      <p className="text-[13px] text-white/50 leading-relaxed italic">
                        {item.results}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-40 text-center">
            <p className="text-white/20 text-[10px] tracking-[0.5em] uppercase italic font-mono">
              Hover to explore multi-dimensional technical depth
            </p>
          </div>
        </motion.div>
      </section>
    </div>
  );
};

const ProjectDetail = () => {
  const { setType } = useCursor();
  const { id } = useParams();
  const navigate = useNavigate();

  const renderContent = () => {
    if (id === "1") {
      return (
        <div className="space-y-32">
          {/* Hero Section */}
          <header className="max-w-4xl">
            <h1 
              onMouseEnter={() => setType('text')}
              onMouseLeave={() => setType('default')}
              className="text-[56px] font-bold text-white mb-6 leading-[1.1] tracking-tight reflection-shimmer"
            >
              “脐”迹—— <br />全球生育率可视化分析平台
            </h1>
            <p className="text-[22px] text-white/40 mb-10 italic font-medium">
              用数据可视化理解人口变化规律 —— 2023.01 - 2023.06
            </p>
            <div className="flex flex-wrap gap-3">
              {["数据分析", "可视化", "Pyecharts", "Python", "信息地理"].map(tag => (
                <span 
                  key={tag} 
                  onMouseEnter={() => setType('tag')}
                  onMouseLeave={() => setType('default')}
                  className="bg-white/5 text-white/40 px-5 py-1.5 rounded-full text-[10px] font-bold tracking-widest uppercase border border-white/5 hover:bg-white/10 hover:text-white transition-all cursor-none"
                >
                  {tag}
                </span>
              ))}
            </div>
          </header>

          {/* Content Section (What) */}
          <section className="grid grid-cols-1 md:grid-cols-5 gap-16 items-center">
            <div className="md:col-span-3 space-y-8 p-12 glass-card rounded-[40px]">
              <h3 className="text-[28px] font-bold text-white flex items-center gap-4">
                <span className="w-8 h-[1px] bg-gradient-purple" />
                项目是什么（What）
              </h3>
              <p className="text-white/60 leading-relaxed text-xl">
                我构建了一个面向公众的数据可视化分析平台，通过交互式图表展示全球生育率变化趋势与影响因素之间的关系。
              </p>
              <p className="text-white/90 leading-relaxed text-xl font-bold">
                用户可以从全球出发，逐步深入到国家层面进行分析。
              </p>
            </div>
            <div className="md:col-span-2 flex justify-center">
              <div className="relative w-56 h-56 glass-card rounded-full flex items-center justify-center group overflow-hidden">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
                  className="text-[100px] opacity-40 grayscale"
                >
                  🌍
                </motion.div>
                <div className="absolute inset-0 bg-gradient-to-t from-purple-500/10 to-transparent pointer-events-none" />
                <div className="absolute bottom-6 text-[10px] font-bold text-white/20 tracking-[0.4em] uppercase font-mono">
                  Global View
                </div>
              </div>
            </div>
          </section>

          {/* Data Pipeline */}
          <section className="glass-card p-16 rounded-[40px]">
            <h3 className="text-[28px] font-bold text-white mb-12 tracking-tight">数据与处理（Data Pipeline）</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
              <div className="space-y-6">
                <h4 className="font-bold text-gradient-purple text-xs uppercase tracking-[0.3em]">数据来源 & 规模</h4>
                <ul className="space-y-4 text-white/50 text-lg">
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 世界银行 / 联合国人口数据库</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 生育率 / GDP / 人口增长率</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 覆盖全球 1959–2020 时间跨度</li>
                </ul>
              </div>
              <div className="space-y-6">
                <h4 className="font-bold text-gradient-purple text-xs uppercase tracking-[0.3em]">处理流程 & 划分</h4>
                <ul className="space-y-4 text-white/50 text-lg">
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 数据清洗（缺失值处理 / 格式统一）</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 多数据源合并与特征工程</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 时间序列划分用于趋势预测</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Model & Analysis */}
          <section className="space-y-12">
            <h3 className="text-[28px] font-bold text-white tracking-tight">模型与分析方法（Model & Analysis）</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { title: "1. 相关性分析", items: ["使用 Pearson 相关系数", "分析生育率与经济因素关系"] },
                { title: "2. 时间序列建模", items: ["使用 ARMA 模型", "对未来生育率进行趋势预测"] },
                { title: "3. 可视化设计", items: ["多图表联动（地图/折线）", "3D地球作为全局入口"] }
              ].map((item, i) => (
                <div key={i} className="p-10 glass-card glass-card-hover rounded-[32px] space-y-6">
                  <h4 className="text-xl font-bold text-white">{item.title}</h4>
                  <ul className="text-sm text-white/40 space-y-3 font-medium">
                    {item.items.map(li => <li key={li} className="flex items-start gap-2"><span>-</span> {li}</li>)}
                  </ul>
                </div>
              ))}
            </div>
            <div className="text-center text-gradient-purple font-black tracking-widest uppercase text-sm">
              实现“分析 + 表达”一体化
            </div>
          </section>

          {/* My Contribution */}
          <section className="bg-white text-black p-16 rounded-[48px] shadow-2xl shadow-white/5">
            <h3 className="text-[32px] font-black mb-12 tracking-tight">我的角色（My Contribution）</h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                "定义产品目标（公众理解复杂数据）",
                "设计分析框架（趋势 / 对比 / 预测）",
                "完成数据处理与分析",
                "设计可视化交互逻辑",
                "独立实现前端页面（Pyecharts + Web）"
              ].map(item => (
                <li key={item} className="flex items-start gap-4">
                  <span className="text-purple-600 font-bold text-xl">/</span>
                  <span className="text-black/80 font-bold text-lg">{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Impact & Reflection */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-16">
            <div className="space-y-8">
              <h3 className="text-[28px] font-bold text-white tracking-tight">结果 & 思考（Impact）</h3>
              <div className="space-y-4 text-white/50 text-lg">
                <p className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> 构建完整的全球生育率 analysis system</p>
                <p className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> 支持多维度数据理解与探索</p>
                <p className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> 将抽象数据转化为可感知的信息</p>
              </div>
            </div>
            <div className="p-10 glass-card rounded-[32px] border-l-4 border-purple-500">
              <h4 className="font-bold text-white text-xl mb-6">核心思考：</h4>
              <ul className="space-y-4 text-white/40 text-base italic">
                <li>"数据分析不仅是计算，更是表达"</li>
                <li>"可视化是降低认知成本的重要手段"</li>
                <li>"产品设计在数据项目中同样关键"</li>
              </ul>
            </div>
          </section>
        </div>
      );
    }

    if (id === "3") {
      return (
        <div className="space-y-32">
          {/* Hero Section */}
          <header className="max-w-4xl">
            <h1 className="text-[56px] font-bold text-white mb-6 leading-[1.1] tracking-tight">
              “脐”迹—— <br />全球生育率可视化分析平台
            </h1>
            <p className="text-[22px] text-white/40 mb-10 italic font-medium">
              用数据可视化理解人口变化规律
            </p>
            <div className="flex flex-wrap gap-3">
              {["数据分析", "可视化", "产品设计", "信息可视化"].map(tag => (
                <span key={tag} className="bg-white/5 text-white/40 px-5 py-1.5 rounded-full text-[10px] font-bold tracking-widest uppercase border border-white/5">
                  {tag}
                </span>
              ))}
            </div>
          </header>

          {/* Content Section (What) */}
          <section className="grid grid-cols-1 md:grid-cols-5 gap-16 items-center">
            <div className="md:col-span-3 space-y-8 p-12 glass-card rounded-[40px]">
              <h3 className="text-[28px] font-bold text-white flex items-center gap-4">
                <span className="w-8 h-[1px] bg-gradient-purple" />
                项目是什么（What）
              </h3>
              <p className="text-white/60 leading-relaxed text-xl">
                我构建了一个面向公众的数据可视化分析平台，通过交互式图表展示全球生育率变化趋势与影响因素之间的关系。
              </p>
              <p className="text-white/90 leading-relaxed text-xl font-bold">
                用户可以从全球出发，逐步深入到国家层面进行分析。
              </p>
            </div>
            <div className="md:col-span-2 flex justify-center">
              <div className="relative w-56 h-56 glass-card rounded-full flex items-center justify-center group overflow-hidden">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
                  className="text-[100px] opacity-40 grayscale"
                >
                  🌍
                </motion.div>
                <div className="absolute inset-0 bg-gradient-to-t from-purple-500/10 to-transparent pointer-events-none" />
                <div className="absolute bottom-6 text-[10px] font-bold text-white/20 tracking-[0.4em] uppercase font-mono">
                  Global View
                </div>
              </div>
            </div>
          </section>

          {/* Data Pipeline */}
          <section className="glass-card p-16 rounded-[40px]">
            <h3 className="text-[28px] font-bold text-white mb-12 tracking-tight">数据与处理（Data Pipeline）</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
              <div className="space-y-6">
                <h4 className="font-bold text-gradient-purple text-xs uppercase tracking-[0.3em]">数据来源 & 规模</h4>
                <ul className="space-y-4 text-white/50 text-lg">
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 世界银行 / 联合国人口数据库</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 生育率 / GDP / 人口增长率</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 覆盖全球 1959–2020 时间跨度</li>
                </ul>
              </div>
              <div className="space-y-6">
                <h4 className="font-bold text-gradient-purple text-xs uppercase tracking-[0.3em]">处理流程 & 划分</h4>
                <ul className="space-y-4 text-white/50 text-lg">
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 数据清洗（缺失值处理 / 格式统一）</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 多数据源合并与特征工程</li>
                  <li className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-white/10" /> 时间序列划分用于趋势预测</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Model & Analysis */}
          <section className="space-y-12">
            <h3 className="text-[28px] font-bold text-white tracking-tight">模型与分析方法（Model & Analysis）</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { title: "1. 相关性分析", items: ["使用 Pearson 相关系数", "分析生育率与经济因素关系"] },
                { title: "2. 时间序列建模", items: ["使用 ARMA 模型", "对未来生育率进行趋势预测"] },
                { title: "3. 可视化设计", items: ["多图表联动（地图/折线）", "3D地球作为全局入口"] }
              ].map((item, i) => (
                <div key={i} className="p-10 glass-card glass-card-hover rounded-[32px] space-y-6">
                  <h4 className="text-xl font-bold text-white">{item.title}</h4>
                  <ul className="text-sm text-white/40 space-y-3 font-medium">
                    {item.items.map(li => <li key={li} className="flex items-start gap-2"><span>-</span> {li}</li>)}
                  </ul>
                </div>
              ))}
            </div>
            <div className="text-center text-gradient-purple font-black tracking-widest uppercase text-sm">
              实现“分析 + 表达”一体化
            </div>
          </section>

          {/* My Contribution */}
          <section className="bg-white text-black p-16 rounded-[48px] shadow-2xl shadow-white/5">
            <h3 className="text-[32px] font-black mb-12 tracking-tight">我的角色（My Contribution）</h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                "定义产品目标（公众理解复杂数据）",
                "设计分析框架（趋势 / 对比 / 预测）",
                "完成数据处理与分析",
                "设计可视化交互逻辑",
                "独立实现前端页面（Pyecharts + Web）"
              ].map(item => (
                <li key={item} className="flex items-start gap-4">
                  <span className="text-purple-600 font-bold text-xl">/</span>
                  <span className="text-black/80 font-bold text-lg">{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Impact & Reflection */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-16">
            <div className="space-y-8">
              <h3 className="text-[28px] font-bold text-white tracking-tight">结果 & 思考（Impact）</h3>
              <div className="space-y-4 text-white/50 text-lg">
                <p className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> 构建完整的全球生育率分析 system</p>
                <p className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> 支持多维度数据理解与探索</p>
                <p className="flex items-center gap-3"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> 将抽象数据转化为可感知的信息</p>
              </div>
            </div>
            <div className="p-10 glass-card rounded-[32px] border-l-4 border-purple-500">
              <h4 className="font-bold text-white text-xl mb-6">核心思考：</h4>
              <ul className="space-y-4 text-white/40 text-base italic">
                <li>"数据分析不仅是计算，更是表达"</li>
                <li>"可视化是降低认知成本的重要手段"</li>
                <li>"产品设计在数据项目中同样关键"</li>
              </ul>
            </div>
          </section>
        </div>
      );
    }

    if (id === "2") {
      return (
        <div className="space-y-32">
          {/* Hero Section */}
          <header className="max-w-4xl">
            <h1 className="text-[56px] font-bold text-white mb-6 leading-[1.1] tracking-tight">
              基于 U-Net + Transformer <br />的虚拟 MRI 生成
            </h1>
            <p className="text-[22px] text-white/40 mb-10 italic font-medium">
              用 AI 减少真实医学影像扫描成本
            </p>
            <div className="flex flex-wrap gap-3">
              {["AI", "医疗", "深度学习", "图像生成"].map(tag => (
                <span key={tag} className="bg-white/5 text-white/40 px-5 py-1.5 rounded-full text-[10px] font-bold tracking-widest uppercase border border-white/5">
                  {tag}
                </span>
              ))}
            </div>
          </header>

          {/* Content Section (What) */}
          <section className="grid grid-cols-1 md:grid-cols-12 gap-10 items-stretch">
            <div className="md:col-span-4 flex flex-col justify-center space-y-8 p-10 glass-card rounded-[32px] border border-white/5">
              <h3 className="text-[24px] font-bold text-white flex flex-col gap-4">
                <span className="w-16 h-[2px] bg-gradient-purple rounded-full" />
                项目是什么 (What)
              </h3>
              <div className="space-y-6">
                <p className="text-white/60 leading-relaxed text-lg">
                  我构建了一个医学影像生成模型，用已有 MRI 数据生成虚拟平扫图像。
                </p>
                <div className="h-[1px] w-full bg-white/5" />
                <p className="text-white/90 leading-relaxed text-xl font-bold italic">
                  核心是：用 AI 预测影像，而非重复扫描。
                </p>
              </div>
            </div>
            <div className="md:col-span-8 flex items-center">
              <div className="relative w-full overflow-hidden glass-card rounded-[32px] border border-white/10 shadow-2xl shadow-purple-500/20" style={{ aspectRatio: '1.6 / 1' }}>
                <iframe 
                  src="//player.bilibili.com/player.html?bvid=BV1fRd8BpEMC&page=1&high_quality=1&danmaku=0&autoplay=0" 
                  scrolling="no" 
                  frameBorder="0" 
                  allowFullScreen={true}
                  className="absolute inset-0 w-full h-full scale-[1.02]"
                  style={{ border: 'none' }}
                />
              </div>
            </div>
          </section>

          {/* Data Pipeline */}
          <section className="glass-card p-16 rounded-[40px]">
            <h3 className="text-[28px] font-bold text-white mb-12 tracking-tight">数据与处理（Data Pipeline）</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
              <div className="space-y-6">
                <h4 className="font-bold text-gradient-purple text-xs uppercase tracking-[0.3em]">数据来源</h4>
                <p className="text-white/70 text-xl font-bold">BraTS 2019 多模态脑部 MRI 数据</p>
                <p className="text-white/40 text-base italic">包含：T1 / T2 加权影像</p>
              </div>
              <div className="space-y-6">
                <h4 className="font-bold text-gradient-purple text-xs uppercase tracking-[0.3em]">处理流程</h4>
                <ul className="grid grid-cols-2 gap-4 text-base text-white/50 font-medium">
                  <li className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-purple-500" /> 图像配准</li>
                  <li className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-purple-500" /> 切片处理 (3D→2D)</li>
                  <li className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-purple-500" /> 标准化 (Max-Min)</li>
                  <li className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-purple-500" /> 数据增强</li>
                </ul>
              </div>
            </div>
          </section>

          {/* My Contribution */}
          <section className="bg-white text-black p-16 rounded-[48px] shadow-2xl shadow-white/5">
            <h3 className="text-[32px] font-black mb-12 tracking-tight">我的角色（My Contribution）</h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[
                "独立搭建深度学习训练环境",
                "实现 U-Net 与 Transformer 融合架构",
                "优化损失函数（SSIM + L1 Loss）",
                "完成模型训练与超参数调优",
                "使用 Gradio 开发可视化交互 Demo"
              ].map(item => (
                <li key={item} className="flex items-start gap-4">
                  <span className="text-purple-600 font-bold text-xl">/</span>
                  <span className="text-black/80 font-bold text-lg">{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      );
    }

    return (
      <div className="text-center py-32">
        <h1 className="text-[56px] font-bold text-white mb-6 tracking-tight">项目详情 #{id}</h1>
        <p className="text-white/40 italic mb-16 text-xl">该项目的详细内容正在整理中...</p>
        <div className="aspect-video rounded-[40px] overflow-hidden mb-16 shadow-2xl glass-card flex items-center justify-center">
          <img src={`https://picsum.photos/seed/detail${id}/1200/800`} alt="Project" className="w-full h-full object-cover opacity-20 grayscale" />
        </div>
      </div>
    );
  };

  return (
    <div className="pt-40 pb-32 px-6 z-10 flex flex-col items-center min-h-screen">
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        className="w-full max-w-[75%] glass-card rounded-[48px] p-20"
      >
        <button 
          onClick={() => navigate("/")} 
          className="flex items-center text-white/40 hover:text-purple-400 transition-colors mb-12 font-bold tracking-widest text-sm uppercase"
        >
          返回 ← Home
        </button>
        
        {renderContent()}

        <div className="mt-20 pt-12 border-t border-white/5 flex justify-center">
          <button 
            onClick={() => navigate("/")}
            className="bg-purple-600 text-white px-12 py-4 rounded-full font-bold shadow-lg hover:shadow-purple-500/20 transition-all flex items-center gap-2"
          >
            返回主页 <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default function App() {
  const [type, setType] = useState<CursorType>('default');
  const [elementRect, setElementRect] = useState<DOMRect | null>(null);

  return (
    <CursorContext.Provider value={{ type, setType, setElementRect }}>
      <BrowserRouter>
        <div className="relative min-h-screen overflow-x-hidden selection:bg-purple-500/30">
          <CustomCursor />
          <BackgroundDecorations />
          <Navbar />
          
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
          </Routes>

          <footer className="py-20 text-center text-white/20 text-xs tracking-[0.5em] uppercase z-10 relative">
            &copy; 2026 施佳佳 &bull; Healing & Professional
          </footer>
        </div>
      </BrowserRouter>
    </CursorContext.Provider>
  );
}
