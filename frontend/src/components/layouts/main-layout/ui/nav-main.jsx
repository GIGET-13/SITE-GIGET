import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { NavLink } from "react-router-dom";

export function NavMain({ items = [] }) {
  const location = useLocation();
  const [openSections, setOpenSections] = useState(new Set());

  // On écoute les changements d’URL
  useEffect(() => {
    let newOpenSection = null;
    for (const item of items) {
      if (item.items?.some((sub) => decodeURIComponent(location.pathname) === sub.url)) {
        newOpenSection = item.title;
        break;
      }
    }

    if (newOpenSection) {
      setOpenSections(new Set([newOpenSection]));
    }
  }, [location.pathname, items]);

  const toggleSection = (title, open) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (open) {
        next.add(title);
      } else {
        next.delete(title);
      }
      return next;
    });
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Navigation</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          if (!item.items || !Array.isArray(item.items)) {
            const isActive = decodeURIComponent(location.pathname) === item.url;
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild tooltip={item.title}>
                  <NavLink
                    to={item.url}
                    className={`flex items-center gap-2 w-full px-2 py-1 rounded-md transition-colors
                      ${
                        isActive
                          ? "bg-blue-500 hover:!bg-blue-600 text-white hover:!text-white dark:bg-muted/30 font-semibold"
                          : "text-black dark:text-white"
                      }`}
                  >
                    {item.icon && (
                      <item.icon
                        className={`w-4 h-4 text-black dark:text-white ${isActive ? "text-white" : ""}`}
                      />
                    )}
                    <span className={isActive ? "text-white" : ""}>{item.title}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }

          const isOpen = openSections.has(item.title);

          return (
            <Collapsible
              key={item.title}
              asChild
              open={isOpen}
              onOpenChange={(open) => toggleSection(item.title, open)}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.title}>
                    {item.icon && <item.icon className="w-4 h-4" />}
                    <span>{item.title}</span>
                    <ChevronRight className="ml-auto group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items.map((subItem) => {
                      const isActive = decodeURIComponent(location.pathname) === subItem.url;
                      return (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton asChild>
                            <NavLink
                              to={subItem.url}
                              className={`block w-full px-2 py-1 rounded-md transition-colors 
                                ${
                                  isActive
                                    ? "bg-blue-500 hover:!bg-blue-600 text-white hover:!text-white dark:bg-muted/30 font-semibold"
                                    : "text-muted-foreground hover:bg-muted/50"
                                }`}
                            >
                              {subItem.title}
                            </NavLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      );
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
