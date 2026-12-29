import {
  Bell, Bed, Building, CalendarClock, Car, ChartLine, CircleHelp, CloudSun, Compass, CreditCard, Download, Film, Fuel, Gift, Hammer, History, Hourglass, House, Hotel, Inbox, Landmark, Map as MapIcon, MapPin, Menu, Monitor, Newspaper, Pencil, Phone,
  Pill, Plane, PlaneTakeoff, Search, Settings, Ship, ShoppingBag, ShoppingCart, Sparkles, Tag, Target, Ticket, TrainFront, Tv, Users, Utensils, Warehouse, Zap, type LucideIcon,
} from 'lucide-react';

/** Every icon the app draws, by name. The card catalog's category icons use the same names. One family, one line weight. */
const ICONS: Record<string, LucideIcon> = {
  home: House, cards: CreditCard, loyalty: Plane, certificates: Ticket, planning: MapIcon, analytics: ChartLine, copilot: Compass, household: Users, settings: Settings,
  search: Search, actions: Zap, bell: Bell, briefings: Newspaper, mail: Inbox, menu: Menu,
  offer: Tag, gift: Gift, expiring: Hourglass, deadline: CalendarClock, target: Target, tasks: Landmark, pin: MapPin, ai: Sparkles, help: CircleHelp, download: Download, history: History, edit: Pencil,
  utensils: Utensils, 'shopping-cart': ShoppingCart, fuel: Fuel, plane: Plane, 'plane-takeoff': PlaneTakeoff, bed: Bed, car: Car, train: TrainFront, monitor: Monitor, pill: Pill, tv: Tv, film: Film,
  hammer: Hammer, warehouse: Warehouse, phone: Phone, building: Building, hotel: Hotel, ship: Ship, bag: ShoppingBag, weather: CloudSun,
};

/** Decorative: the words next to it say what it is. An unknown name draws the tag. */
export function Icon({ name, className = 'h-[1.15em] w-[1.15em]' }: { name: string | null | undefined; className?: string }) {
  const Glyph = (name && ICONS[name]) || Tag;
  return <Glyph aria-hidden strokeWidth={1.75} className={`shrink-0 ${className}`} />;
}
