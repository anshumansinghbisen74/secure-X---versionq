import React from 'react';
import { Send, FolderDown, Link2, User, Sparkles } from 'lucide-react';

export type TabType = 'send' | 'my-files' | 'shared' | 'profile';

interface NavigationProps {
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
  unreadCount?: number;
  activeSharesCount?: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  unreadCount = 0,
  activeSharesCount = 0,
}) => {
  const tabs = [
    {
      id: 'send' as TabType,
      label: 'Send File',
      icon: Send,
    },
    {
      id: 'my-files' as TabType,
      label: 'My Files',
      icon: FolderDown,
    },
    {
      id: 'shared' as TabType,
      label: 'Shared Files',
      icon: Link2,
      badge: activeSharesCount > 0 ? activeSharesCount : undefined,
    },
    {
      id: 'profile' as TabType,
      label: 'Profile',
      icon: User,
      badge: unreadCount > 0 ? unreadCount : undefined,
      badgeColor: 'bg-rose-500 text-white',
    },
  ];

  return (
    <nav className="w-full bg-[#05070A]/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 flex items-center justify-around shrink-0 select-none z-20">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            id={`nav-tab-${tab.id}`}
            onClick={() => onSelectTab(tab.id)}
            className={`flex-1 flex flex-col items-center justify-center py-1 relative rounded-xl transition-all duration-150 focus:outline-none cursor-pointer ${
              isActive ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Icon
                className={`w-5 h-5 transition-transform ${
                  isActive ? 'scale-110 stroke-[2.4] drop-shadow-[0_0_8px_rgba(34,211,238,0.4)]' : 'stroke-[1.8]'
                }`}
              />
              {tab.badge !== undefined && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full ${
                    tab.badgeColor || 'bg-cyan-400 text-slate-950'
                  } text-[9px] font-extrabold flex items-center justify-center shadow-sm`}
                >
                  {tab.badge}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] tracking-wider mt-1 transition-colors ${
                isActive ? 'font-bold text-cyan-400' : 'font-medium text-slate-400'
              }`}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
