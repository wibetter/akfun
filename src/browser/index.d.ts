export type AssetCallback = (success?: boolean) => void;
export interface AssetOptions {
  /** 首次请求的超时时间，默认 30 秒，单位为毫秒。 */
  timeout?: number;
}
export function noop(): void;
export function loadRemoteJs(src: string, callback?: AssetCallback, options?: AssetOptions): void;
export function loadRemoteJsPromise(src: string, options?: AssetOptions): Promise<boolean>;
export function loadRemoteCSS(href: string, callback?: AssetCallback, options?: AssetOptions): void;
export function loadRemoteCSSPromise(href: string, options?: AssetOptions): Promise<boolean>;
