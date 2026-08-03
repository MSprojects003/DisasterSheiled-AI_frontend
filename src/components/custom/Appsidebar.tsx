// components/Sidebar.tsx
import { Link, useLocation } from 'react-router-dom';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Home,
  LineChart,
  Settings,
  LogOut,
  User,
  Shield,
  Bot,
} from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import whiteLogo from '@/assets/logo/white_logo.png';
import blackLogo from '@/assets/logo/black_logo.png';
import {type ReactNode } from 'react';

// Types
interface NavigationItem {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

interface UserInfo {
  name: string;
  email: string;
  avatar?: string;
}

interface SidebarComponentProps {
  children: ReactNode;
  user?: UserInfo;
  onSignOut?: () => void;
  logoText?: string;
  logoSubtext?: string;
}

const SidebarComponent: React.FC<SidebarComponentProps> = ({
  children,
  user = { name: 'John Doe', email: 'john@example.com' },
  onSignOut,
}) => {
  const location = useLocation();
  const { theme } = useTheme();

  const resolvedTheme =
    theme === 'system'
      ? typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme

  const logoSrc = resolvedTheme === 'dark' ? whiteLogo : blackLogo;

  const navigationItems: NavigationItem[] = [
    {
      title: 'Dashboard',
      icon: Home,
      href: '/dashboard',
    },
    {
      title: 'Risk Prediction',
      icon: Shield,
      href: '/risk-prediction',
    },
    {
      title: 'AI Chats',
      icon: Bot,
      href: '/ai-chats',
    },
    {
      title: 'Analytics',
      icon: LineChart,
      href: '/analytics',
    },
  ];

  const handleSignOut = () => {
    if (onSignOut) {
      onSignOut();
    } else {
      // Default sign out logic
      console.log('Signing out...');
      localStorage.removeItem('token');
      // window.location.href = '/login';
    }
  };

  // Get user initials for avatar fallback
  const getUserInitials = (name: string): string => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <Sidebar className="border-r">
          {/* Header with Logo */}
          <SidebarHeader className="border-b px-6 py-4">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-none bg-transparent">
                <img src={logoSrc} alt="Disaster Shield AI logo" className="h-8 w-auto" />
              </div>
              <div className="flex flex-col">
                 
              </div>
            </div>
          </SidebarHeader>

          {/* Navigation Links */}
          <SidebarContent className="px-3 py-4">
            <SidebarMenu>
              {navigationItems.map((item) => {
  const isActive = location.pathname === item.href
  return (
    <SidebarMenuItem key={item.href}>
      <SidebarMenuButton
        render={
          <Link to={item.href} className="flex w-full items-center gap-3" />
        }
        className={`w-full ${
          isActive
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : "hover:bg-accent"
        }`}
      >
        <item.icon className="size-4 shrink-0" />
        <span className="truncate">{item.title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
})}
            </SidebarMenu>
          </SidebarContent>

          {/* Footer with Sign Out */}
          <SidebarFooter className="border-t px-3 py-4">
            <div className="flex items-center justify-between">
              <DropdownMenu>
                <DropdownMenuTrigger  >
                  <button type="button" className="flex items-center gap-2 px-2 hover:bg-transparent">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.avatar} alt={user.name} />
                      <AvatarFallback>{getUserInitials(user.name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col items-start text-sm">
                      <span className="font-medium">{user.name}</span>
                      <span className="text-xs text-muted-foreground">{user.email}</span>
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>My Account</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/profile" className="flex w-full items-center gap-2">
                        <User className="mr-2 h-4 w-4" />
                        <span>Profile</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Settings className="mr-2 h-4 w-4" />
                      <span>Settings</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <div className="flex items-center justify-between border-b px-6 py-3">
            <div className="flex items-center gap-4">
              <SidebarTrigger />
              <h1 className="text-xl font-semibold">
                {navigationItems.find((item) => item.href === location.pathname)?.title || 'Dashboard'}
              </h1>
            </div>
            {/* Optional: Add more header actions here */}
          </div>
          <div className="p-6">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default SidebarComponent;