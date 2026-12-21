// petal-map-web 类型声明
import type { App, Component } from 'vue'

export interface LatLng { lat: number; lng: number }
export interface PetalNavigationProps {
  apiKey?: string
  center?: LatLng
  zoom?: number
  mode?: 'driving' | 'walking' | 'bicycling'
  destination?: LatLng | null
  origin?: LatLng | null
  theme?: 'light' | 'dark' | 'auto'
  locale?: string
  offRouteThreshold?: number
  speedLimit?: number
}
export interface PetalNavigationEmits {
  (e: 'route-planned', routes: unknown[]): void
  (e: 'nav-start'): void
  (e: 'nav-stop'): void
  (e: 'arrive'): void
  (e: 'off-route', distance: number): void
  (e: 'error', message: string): void
  (e: 'update:destination', v: LatLng | null): void
  (e: 'update:mode', v: string): void
}
export const PetalNavigation: Component
export const MapCanvas: Component
export const PlanPanel: Component
export const RouteSheet: Component
export const NaviHud: Component
export const ArriveCard: Component
export const ToastHost: Component
export const ManeuverIcon: Component
export const UiIcon: Component
export const store: Record<string, any>
export function install(app: App, options?: { key?: string; registerAll?: boolean; locale?: string }): void
export function tt(key: string, params?: Record<string, unknown>): string
export function setLocale(locale: string): boolean
export function getLocale(): string
export function addLocale(locale: string, pack: Record<string, string>): void
export function locales(): string[]
export function mount(el: string | Element, options?: PetalNavigationProps & { key?: string }): App
declare const plugin: { install: typeof install }
export default plugin
export function usePetalMap(): { store: typeof store; ctx: any; actions: any }
export function useMap(): any
export function useLocation(): any
export function useNavigation(): any
export function useSearch(): any
export function usePlanning(): any
