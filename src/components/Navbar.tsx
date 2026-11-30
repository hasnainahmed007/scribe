import React from 'react';
import { ActiveTab } from '../types';
import {
  LogOut,
  Settings,
  HelpCircle,
  MessageSquare,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Tooltip } from './ui/Tooltip';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenPricing: () => void;
  onOpenSettings?: () => void;
  onOpenOnboarding?: () => void;
  onOpenInquiry?: () => void;
  hasSegments: boolean;
  onScrollToSection?: (sectionId: string) => void;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenAuth,
  onOpenSettings,
  onOpenOnboarding,
  onOpenInquiry,
  isSidebarOpen = false,
  onToggleSidebar,
}) => {
  const { user, isAuthenticated, isSuperAdmin, logout } = useAuth();

  const handleLandingNav = (sectionId: string) => {
    if (activeTab !== 'landing') {
      setActiveTab('landing');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 h-[57px] bg-[#121212]/95 backdrop-blur-md border-b border-[#282828] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-6">
      {/* Zone 1: Brand Wordmark + Mobile Sidebar Toggle for Creator Workspace */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
        {isAuthenticated && !isSuperAdmin && onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-1.5 -ml-1 text-[#9ca3af] hover:text-[#e4e7ec] rounded-lg hover:bg-[#282828] transition-colors cursor-pointer"
            aria-label={isSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        )}

        <button
          onClick={() => {
            if (!isAuthenticated) setActiveTab('landing');
            else if (isSuperAdmin) setActiveTab('admin');
            else setActiveTab('studio');
          }}
          className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#e4e7ec] hover:text-[#4cc37c] transition-colors whitespace-nowrap shrink-0 font-display cursor-pointer"
        >
          <div className="w-7 h-7 rounded-full bg-[#1db954] text-[#08100b] flex items-center justify-center font-bold text-sm tracking-normal">
            S
          </div>
          <span className="font-semibold">Scriby</span>
        </button>
      </div>

      {/* Zone 2: Visitor Landing Links Only (Creator Nav Lives in Sidebar) */}
      <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
        {!isAuthenticated && (
          <div className="flex items-center gap-6 text-[#9ca3af]">
            <button
              onClick={() => handleLandingNav('home')}
              className="hover:text-[#e4e7ec] transition-colors cursor-pointer whitespace-nowrap"
            >
              Home
            </button>
            <button
              onClick={() => handleLandingNav('about')}
              className="hover:text-[#e4e7ec] transition-colors cursor-pointer whitespace-nowrap"
            >
              About
            </button>
            <button
              onClick={() => handleLandingNav('pricing')}
              className="hover:text-[#e4e7ec] transition-colors cursor-pointer whitespace-nowrap"
            >
              Pricing
            </button>
            <button
              onClick={() => handleLandingNav('contact')}
              className="hover:text-[#e4e7ec] transition-colors cursor-pointer whitespace-nowrap"
            >
              Contact
            </button>
          </div>
        )}
      </nav>

      {/* Zone 3: Primary Action & Profile */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Visitor Actions */}
        {!isAuthenticated && (
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => onOpenAuth('login')}
              className="text-xs font-semibold text-[#9ca3af] hover:text-[#e4e7ec] px-2.5 sm:px-3 py-2 transition-all cursor-pointer"
            >
              Sign In
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="px-4 sm:px-5 py-2 text-xs font-semibold text-[#08100b] bg-[#1db954] hover:bg-[#1aa34a] rounded-full transition-all cursor-pointer shadow-sm"
            >
              Get Started
            </button>
          </div>
        )}

        {/* SuperAdmin User Section */}
        {isAuthenticated && isSuperAdmin && user && (
          <div className="flex items-center gap-1.5 sm:gap-3">
            <div className="hidden sm:block text-right text-xs">
              <span className="text-[#e4e7ec] font-semibold">{user.name}</span>
              <span className="text-[#4a4e57] mx-1.5">·</span>
              <span className="text-purple-300/90 font-mono">SuperAdmin</span>
            </div>

            {onOpenSettings && (
              <Tooltip content="Settings" side="bottom">
                <button
                  onClick={onOpenSettings}
                  className="p-1.5 sm:p-2 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] transition-colors cursor-pointer"
                  aria-label="Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            <Tooltip content="Sign Out" side="bottom">
              <button
                onClick={() => {
                  logout();
                  setActiveTab('landing');
                }}
                className="p-1.5 sm:p-2 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] transition-colors cursor-pointer"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        )}

        {/* Creator User Section */}
        {isAuthenticated && !isSuperAdmin && user && (
          <div className="flex items-center gap-1 sm:gap-2.5">
            {/* Unboxed Metadata with Typographic Separator */}
            <div className="hidden sm:block text-right text-xs">
              <span className="text-[#d0d5dd] font-semibold truncate max-w-[120px] inline-block align-bottom">
                {user.name}
              </span>
              <span className="text-[#4a4e57] mx-1.5">·</span>
              <span className="font-mono tabular-nums text-[#3fb970] font-semibold">
                {user.creditsRemaining}m
              </span>
              <span className="text-[#9ca3af] text-[11px]"> left</span>
            </div>


            {onOpenInquiry && (
              <Tooltip content="Send Inquiry / Support" side="bottom">
                <button
                  onClick={onOpenInquiry}
                  className="p-1.5 sm:p-2 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] transition-colors cursor-pointer"
                  aria-label="Send Inquiry / Support"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            {onOpenOnboarding && (
              <Tooltip content="Product Tour" side="bottom">
                <button
                  onClick={onOpenOnboarding}
                  className="p-1.5 sm:p-2 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] transition-colors cursor-pointer"
                  aria-label="Product Tour"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            {onOpenSettings && (
              <Tooltip content="Studio Settings" side="bottom">
                <button
                  onClick={onOpenSettings}
                  className="p-1.5 sm:p-2 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] transition-colors cursor-pointer"
                  aria-label="Studio Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            <Tooltip content="Sign Out" side="bottom">
              <button
                onClick={() => {
                  logout();
                  setActiveTab('landing');
                }}
                className="p-1.5 sm:p-2 text-[#9ca3af] hover:text-[#e4e7ec] rounded-full hover:bg-[#282828] transition-colors cursor-pointer"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        )}
      </div>
    </header>
  );
};
