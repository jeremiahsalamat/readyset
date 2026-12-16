"""Writes the claude.ai copy's page as one complete HTML document.

    python dev/artifact_page.py <output file>

readyset.html (built by build.py) is the page without an html/head/body wrapper: the publisher used to add
one, and now takes only a complete document. This puts the same wrapper around it that the published copy
has had since its first version (the root's safe-area padding included: the copy's layout was set against
it), with the title in its head and a search description after it. It reads readyset.html and writes only
the file named.
"""
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TITLE = '<title>ReadySet</title>\n'
SEARCH = ('<meta name="claude:search" content="ReadySet is an adaptive four-day powerlifting program and workout '
          'logger for squat, bench press and deadlift. You check in before each session, log sets with RPE, rest '
          'with a timer, and the plan adjusts loads, sets and deloads to your recovery. A one-column phone app '
          'with Today, Program, History and Settings tabs, charts of estimated one-rep maxes and weekly training '
          'volume, light and dark.">\n')
WRAP = ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">\n' + TITLE + SEARCH +
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);'
        'padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}'
        'body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}'
        'img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n')


def main():
    if len(sys.argv) != 2:
        raise SystemExit('usage: python dev/artifact_page.py <output file>')
    with io.open(os.path.join(ROOT, 'readyset.html'), encoding='utf-8', newline='') as f:
        page = f.read()
    if page.count(TITLE) != 1 or '\r' in page:
        raise SystemExit('readyset.html is not as build.py writes it: run python build.py first')
    page = page.replace(TITLE, '')  # the title moves to the head
    with io.open(sys.argv[1], 'w', encoding='utf-8', newline='\n') as f:
        f.write(WRAP + page + '</body></html>\n')
    print('wrote %s (%d KB)' % (sys.argv[1], os.path.getsize(sys.argv[1]) // 1024))


if __name__ == '__main__':
    main()
