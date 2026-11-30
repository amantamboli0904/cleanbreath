import React from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Eye,
  Home,
  LayoutDashboard,
  ListTodo,
  MessageCircle,
  Settings2,
  Sparkles,
  Users,
  Wind,
} from 'lucide-react';
import type { TabId } from '../types/cleanbreath.ts';
import type { Translations } from '../lib/i18n.ts';

interface TopNavProps {
  activeTab: TabId;
  activeSubFocus: 'overview' | 'plan';
  onSelectTab: (tab: TabId, subFocus?: 'overview' | 'plan') => void;
  onOpenSetup: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  simpleMode: boolean;
  onToggleSimpleMode: () => void;
  kidsMode: boolean;
  onToggleKidsMode: () => void;
  t: Translations;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  activeSubFocus,
  onSelectTab,
  onOpenSetup,
  collapsed,
  onToggleCollapse,
  simpleMode,
  onToggleSimpleMode,
  kidsMode,
  onToggleKidsMode,
  t,
}) => {
  const sidebarItems: Array<{
    id: string;
    tab: TabId;
    subFocus?: 'overview' | 'plan';
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'overview',
      tab: 'today',
      subFocus: 'overview',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'plan',
      tab: 'today',
      subFocus: 'plan',
      label: 'Daily Pipelines',
      icon: <ListTodo className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'home_masks',
      tab: 'home_masks',
      label: t.navHomeMasks,
      icon: <Home className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'impact',
      tab: 'impact',
      label: t.navImpact,
      icon: <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'community',
      tab: 'community',
      label: t.navCommunity,
      icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'ask',
      tab: 'ask',
      label: t.navAsk,
      icon: <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
  ];

  const mobileNavItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'today', label: t.navToday, icon: <LayoutDashboard className="w-5 h-5" aria-hidden="true" /> },
    { id: 'home_masks', label: t.navHomeShort, icon: <Home className="w-5 h-5" aria-hidden="true" /> },
    { id: 'impact', label: t.navImpact, icon: <Activity className="w-5 h-5" aria-hidden="true" /> },
    { id: 'community', label: t.navCommunity, icon: <Users className="w-5 h-5" aria-hidden="true" /> },
    { id: 'ask', label: t.navAsk, icon: <MessageCircle className="w-5 h-5" aria-hidden="true" /> },
  ];

  return (
    <>
      {/* Desktop Dark Charcoal Sidebar (InsuredMine SaaS Workbench style) */}
      <aside
        aria-label="Workspace sidebar"
        className={`hidden md:flex flex-col shrink-0 bg-[#262F36] text-slate-300 border-r border-slate-800 relative transition-all duration-200 select-none no-print ${
          collapsed ? 'w-16' : 'w-56'
        }`}
      >
        {/* Collapse Toggle on Border Seam */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="absolute -right-3 top-11 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        {/* Brand Header */}
        <div className="h-14 flex items-center gap-2.5 px-4 border-b border-white/10">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('today', 'overview');
            }}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-2 focus-visible:outline-amber-400 rounded"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-400">
              <Wind className="w-4 h-4" aria-hidden="true" />
            </span>
            {!collapsed && (
              <span className="font-display text-sm font-bold tracking-wider uppercase text-white truncate">
                {t.brand}
              </span>
            )}
          </a>
        </div>

        {/* Main Navigation */}
        <nav aria-label="Primary navigation" className="flex-1 py-3 space-y-0.5 overflow-y-auto">
          {sidebarItems.map((item) => {
            const isActive =
              !simpleMode &&
              activeTab === item.tab &&
              (item.tab !== 'today' || activeSubFocus === (item.subFocus ?? 'overview'));

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.tab, item.subFocus)}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`relative w-full flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  collapsed ? 'justify-center px-0' : ''
                } ${
                  isActive
                    ? 'bg-[#3C4750] text-white font-semibold'
                    : 'text-slate-300/90 hover:bg-white/5 hover:text-white font-medium'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1 bottom-1 w-0.5 bg-amber-400 rounded-r"
                  />
                )}
                {item.icon}
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}

          <div className="my-3 mx-3 border-t border-white/10" />

          <button
            type="button"
            onClick={onToggleSimpleMode}
            aria-pressed={simpleMode}
            title={collapsed ? t.simpleMode : undefined}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
              collapsed ? 'justify-center px-0' : ''
            } ${
              simpleMode
                ? 'bg-amber-500/20 text-amber-200 font-semibold'
                : 'text-slate-300/80 hover:bg-white/5 hover:text-white font-medium'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">{t.simpleMode}</span>}
          </button>

          <button
            type="button"
            onClick={onToggleKidsMode}
            aria-pressed={kidsMode}
            title={collapsed ? t.kidsMode : undefined}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
              collapsed ? 'justify-center px-0' : ''
            } ${
              kidsMode
                ? 'bg-emerald-500/20 text-emerald-200 font-semibold'
                : 'text-slate-300/80 hover:bg-white/5 hover:text-white font-medium'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">{t.kidsMode}</span>}
          </button>
        </nav>

        {/* Bottom Setup Button */}
        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={onOpenSetup}
            title={collapsed ? t.setupBtn : undefined}
            className={`w-full flex items-center gap-2.5 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs py-2.5 transition-colors whitespace-nowrap min-h-[38px] focus-visible:outline-2 focus-visible:outline-white ${
              collapsed ? 'justify-center px-0' : 'px-3'
            }`}
          >
            <Settings2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">{t.setupBtn}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation (Compact <= 15% height) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 no-print"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {mobileNavItems.map((item) => {
            const isActive = !simpleMode && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[48px] px-1 transition-colors ${
                  isActive
                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                {item.icon}
                <span className="mt-1 text-[10px] leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
