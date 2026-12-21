// petal-map-service 类型声明（纯 JS 地图/导航逻辑）
export interface LatLng { lat: number; lng: number }
export interface DirectionsRequest { origin: LatLng; destination: LatLng; mode?: 'driving' | 'walking' | 'bicycling'; alternatives?: boolean }
export function planRoute(req: DirectionsRequest): Promise<any>
export function search(query: string, bias?: LatLng | null): Promise<any[]>
export function searchParking(center: LatLng, radius?: number): Promise<any[]>
export function getCurrentPosition(): Promise<any>
export function startWatch(onFix: (f: any) => void, onError: (msg: string, code: number) => void): number | null
export function stopWatch(id: number | null): void
export function loadHWMapSdk(): Promise<any>
export function createMap(div: HTMLElement, center: LatLng, sourceType?: 'vector' | 'raster'): any
export interface ServiceOptions { apiKey?: string; locale?: string; state?: any; thresholds?: Record<string, number>; timeouts?: Record<string, number> }
export interface ServiceInstance { config: any; ctx: any; state: any; on(ev: string, fn: (p: any) => void): () => void; emit(ev: string, p?: any): void; [method: string]: any }
export function createService(options?: ServiceOptions): ServiceInstance
export class PetalNavError extends Error { code: string; messageKey: string; params: Record<string, unknown> }
export const ERROR_CODES: Record<string, string>
export function initMap(div: HTMLElement): Promise<void>
export function startNavi(): void
export function stopNavi(): void
export function backToNavi(): void
export function reroute(force?: boolean): Promise<void>
export function plan(): Promise<void>
export function setDestination(latlng: LatLng, name?: string): void
export function setMode(mode: string): void
export function haversine(a: LatLng, b: LatLng): number
export function bearing(a: LatLng, b: LatLng): number
export function tangentSmooth(points: LatLng[], cum: number[], s: number, win?: number): number | null
export const ctx: any
