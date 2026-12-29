"""Makes the file with the lowest Buy It Now price of every item in the Auction House, and what NPCs pay, from Hypixel's public pages.

    python -I tools/make_prices.py prices.json.gz

A copy of this runs every few minutes in the repository of the website (tools/website/prices.yml), and the mod downloads what it makes. When
the format changes in a way that older versions can not read, the file needs a new name (v2.json.gz).

The names are those of the item list: the SkyBlock ID, for pets, books and runes with ; and the rarity or level.
"""
import base64
import concurrent.futures
import gzip
import json
import struct
import sys
import time
import urllib.request

API = 'https://api.hypixel.net/v2/'
TIERS = {name: i for i, name in enumerate('COMMON UNCOMMON RARE EPIC LEGENDARY MYTHIC'.split())}
# What a pet needs for its highest level, by rarity. Their prices have +MAX behind the name.
PET_EXP = [5624785, 8644220, 12626665, 18608500, 25353230, 25353230]
DRAGONS = ('GOLDEN_DRAGON', 'JADE_DRAGON', 'ROSE_DRAGON')
DRAGON_EXP = 210255385
# Percent that a dungeon drop has on top at best.
PERFECT = 50
AT_ONCE = 4
TRIES = 4
# Fewer than this is not the whole Auction House.
FEWEST_ITEMS = 1500
FEWEST_NPC = 1000


def ask(path):
    request = urllib.request.Request(API + path, headers={'User-Agent': 'orinth-prices', 'Accept-Encoding': 'gzip'})
    for n in range(TRIES):
        try:
            with urllib.request.urlopen(request, timeout=30) as answer:
                data = answer.read()
                if answer.headers.get('Content-Encoding') == 'gzip':
                    data = gzip.decompress(data)
            page = json.loads(data)
            if page.get('success'):
                return page
            problem = page.get('cause')
        except (OSError, ValueError) as e:
            problem = e
        time.sleep(2 * n + 1)
    raise SystemExit(f'{path}: {problem}')


SIZES = {1: 'b', 2: 'h', 3: 'i', 4: 'q', 5: 'f', 6: 'd'}


def nbt(data):
    """Everything in a file of Minecraft's own format, as dicts and lists."""
    at = 0

    def take(kind):
        nonlocal at
        value = struct.unpack_from('>' + kind, data, at)[0]
        at += struct.calcsize('>' + kind)
        return value

    def text():
        nonlocal at
        size = take('H')
        at += size
        return data[at - size:at].decode('utf8', 'replace')

    def read(tag):
        nonlocal at
        if tag in SIZES:
            return take(SIZES[tag])
        if tag == 8:
            return text()
        if tag == 9:
            inner, size = take('b'), take('i')
            return [read(inner) for _ in range(size)]
        if tag == 10:
            found = {}
            while (inner := take('b')) != 0:
                name = text()
                found[name] = read(inner)
            return found
        if tag in (7, 11, 12):
            size = take('i')
            at += size * {7: 1, 11: 4, 12: 8}[tag]
            return None
        raise ValueError(f'tag {tag}')

    tag = take('b')
    text()
    return read(tag)


def key(extra):
    """What the item list calls it, or None for what has no price of its own."""
    name = extra.get('id')
    if name == 'PET':
        pet = json.loads(extra['petInfo'])
        return f"{pet['type']};{TIERS[pet['tier']]}"
    several = {'ENCHANTED_BOOK': 'enchantments', 'RUNE': 'runes', 'UNIQUE_RUNE': 'runes'}.get(name)
    if several:
        one = extra.get(several) or {}
        if len(one) != 1:
            return None
        (kind, level), = one.items()
        return f"{kind.upper()}{'_RUNE' if several == 'runes' else ''};{level}"
    # Every one of these is different.
    return None if name in ('POTION', 'ATTRIBUTE_SHARD', 'NEW_YEAR_CAKE') else name.replace(':', '-')


def best(name, extra):
    """The second name of what is worth much more than others with the same ID, or None."""
    if extra['id'] == 'PET':
        kind, _, tier = name.rpartition(';')
        return name + '+MAX' if json.loads(extra['petInfo']).get('exp', 0) >= (DRAGON_EXP if kind in DRAGONS else PET_EXP[int(tier)]) else None
    # Dungeon drops with the highest score. The floor counts too.
    if extra.get('baseStatBoostPercentage') == PERFECT:
        return f"{name}+{PERFECT}" + (f"/{extra['item_tier']}" if 'item_tier' in extra else '')
    return None


def lowest(pages):
    bins, seen, odd = {}, set(), 0
    for page in pages:
        for auction in page['auctions']:
            if not auction.get('bin') or auction.get('claimed') or auction['uuid'] in seen:
                continue
            seen.add(auction['uuid'])
            try:
                item = nbt(gzip.decompress(base64.b64decode(auction['item_bytes'])))['i'][0]
                extra = item['tag']['ExtraAttributes']
                name = key(extra)
                top = best(name, extra) if name else None
                price = auction['starting_bid'] / max(1, item.get('Count', 1))
            except (KeyError, IndexError, ValueError, TypeError, struct.error, OSError):
                odd += 1
                continue
            if name:
                bins[name] = min(price, bins.get(name, price))
                if top:
                    bins[top] = min(price, bins.get(top, price))
    print(f'{len(seen)} auctions, {len(bins)} items, {odd} not read')
    if odd > len(seen) / 20:
        raise SystemExit('Too many could not be read')
    return bins


def main():
    first = ask('skyblock/auctions?page=0')
    with concurrent.futures.ThreadPoolExecutor(AT_ONCE) as pool:
        shop = pool.submit(ask, 'resources/skyblock/items')
        rest = list(pool.map(lambda n: ask(f'skyblock/auctions?page={n}'), range(1, first['totalPages'])))
    bins = lowest([first] + rest)
    npc = {i['id']: i['npc_sell_price'] for i in shop.result()['items'] if i.get('npc_sell_price')}
    if len(bins) < FEWEST_ITEMS or len(npc) < FEWEST_NPC:
        raise SystemExit(f'Only {len(bins)} and {len(npc)} prices')
    tidy = lambda prices: {k: round(v, 1) if v % 1 else int(v) for k, v in sorted(prices.items())}
    text = json.dumps({'made': first['lastUpdated'] // 1000, 'bins': tidy(bins), 'npc': tidy(npc)}, separators=(',', ':'))
    with open(sys.argv[1], 'wb') as out:
        out.write(gzip.compress(text.encode(), 9, mtime=0))


if __name__ == '__main__':
    main()
