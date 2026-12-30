#!/usr/bin/env python3
"""Local preview: python3 dev.py (Google login requires an HTTP origin)."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

APP_DIR = Path(__file__).resolve().parent
SITE_DIR = APP_DIR.parent


class PreviewHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path == '/':
            self.send_response(302)
            self.send_header('Location', '/babyDeliverySchedule/')
            self.end_headers()
            return
        super().do_GET()

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        resolved = Path(self.translate_path(path)).resolve()
        allowed = any(resolved == root or root in resolved.parents
                      for root in (APP_DIR, SITE_DIR / 'babyName', SITE_DIR / 'assets'))
        if not allowed or any(part.startswith('.') for part in Path(path).parts):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000)
    args = parser.parse_args()
    handler = partial(PreviewHandler, directory=str(SITE_DIR))
    try:
        server = ThreadingHTTPServer(('127.0.0.1', args.port), handler)
    except OSError as error:
        parser.exit(1, f'起動できません：{error}\nポートが使用中の場合は、先に起動したサーバーを終了してください。\n')
    print(f'確認用URL：http://localhost:{args.port}/babyDeliverySchedule/', flush=True)
    print('変更後はブラウザを再読み込み。終了：Ctrl+C', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
