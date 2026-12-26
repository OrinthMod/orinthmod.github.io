"""Makes the data of the item list (assets/orinth/items.json.gz) from a download of the NotEnoughUpdates repository (MIT).

    python -I tools/make_items.py NotEnoughUpdates-REPO-master.zip [where to write it]

A copy of this also runs every day in the repository of the website, where the mod looks for a newer list. When the format changes in a way
that older versions can not read, that one needs a new name (v2.json.gz).
"""
import base64
import calendar
import collections
import gzip
import json
import os
import re
import sys
import zipfile

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'main', 'resources', 'assets', 'orinth', 'items.json.gz')
DYES = 'black red green brown blue purple cyan light_gray gray pink lime yellow light_blue magenta orange white'.split()
# What the names and numbers of old versions are called today. Only for what has no picture that the game itself knows.
OLD = {'golden_horse_armor': 'golden_horse_armor', 'yellow_flower': 'dandelion', 'deadbush': 'dead_bush', 'melon': 'melon_slice',
       'heavy_weighted_pressure_plate': 'heavy_weighted_pressure_plate', 'spawn_egg': 'zombie_spawn_egg', 'fish': 'cod', 'cooked_fish': 'cooked_cod',
       'noteblock': 'note_block', 'mob_spawner': 'spawner', 'monster_egg': 'infested_stone', 'boat': 'oak_boat'}
DYE_ITEMS = {0: 'ink_sac', 2: 'green_dye', 3: 'cocoa_beans', 4: 'lapis_lazuli', 5: 'purple_dye', 7: 'light_gray_dye', 8: 'gray_dye',
             10: 'lime_dye', 15: 'bone_meal'}
SKULLS = {0: 'skeleton_skull', 1: 'wither_skeleton_skull', 2: 'zombie_head', 3: 'player_head', 4: 'creeper_head', 5: 'dragon_head'}
FLOWERS = {0: 'poppy', 2: 'allium'}
PLANTS = {0: 'sunflower', 4: 'rose_bush'}
POTIONS = {1: 0xCD5CAB, 2: 0x7CAFC6, 3: 0xE49A3A, 4: 0x4E9331, 5: 0xF82423, 6: 0x1F1FA1, 8: 0x484D48, 9: 0x932423, 10: 0x5A6C81, 11: 0x22FF4C,
           12: 0x430A09, 13: 0x2E5299, 14: 0x7F8392}
NOT_ITEMS = re.compile(r'_(NPC|MONSTER|BOSS|MINIBOSS|ANIMAL|SC|MAYOR)$')
RARITIES = 'COMMON UNCOMMON RARE EPIC LEGENDARY MYTHIC'.split()
RARITY = re.compile(r'(?:VERY SPECIAL|SPECIAL|COMMON|UNCOMMON|RARE|EPIC|LEGENDARY|MYTHIC|DIVINE|SUPREME|ULTIMATE|ADMIN)\b(.*)')
# The order of the list.
GROUPS = [('SWORD', 'LONGSWORD', 'BOW', 'SHORTBOW', 'WAND', 'GAUNTLET', 'ARROW', 'QUIVER', 'ARROW POISON', 'DEPLOYABLE'),
          ('HELMET', 'HATCESSORY', 'CHESTPLATE', 'LEGGINGS', 'BOOTS'), ('NECKLACE', 'CLOAK', 'BELT', 'GLOVES', 'BRACELET'),
          ('PICKAXE', 'DRILL', 'AXE', 'HOE', 'SHOVEL', 'SHEARS', 'VACUUM', 'WATERING CAN', 'CHISEL', 'LASSO', 'FISHING NET', 'TRAP'),
          ('FISHING ROD', 'FISHING WEAPON', 'BAIT', 'TROPHY FISH', 'ROD PART'), ('ACCESSORY', 'POWER STONE'), ('PET',), ('PET ITEM',),
          ('REFORGE STONE', 'GEMSTONE', 'DRILL PART', 'DYE'), ('',), ('MINION',), ('BLOCK', 'CARNIVAL MASK', 'TRAVEL SCROLL', 'PORTAL', 'MEMENTO'),
          ('COSMETIC',), ('RUNE',), ('POTION',), ('BOOK',), ('VANILLA',)]
PLACE = {name: i for i, names in enumerate(GROUPS) for name in names}


def plain(text):
    return re.sub('§.', '', text)


def picture(entry, nbt):
    """The item of the game, and the model Hypixel's own resource pack has for it (or nothing)."""
    model = re.search(r'ItemModel:"([^"]+)"', nbt)
    if model and model[1].startswith('minecraft:'):
        return model[1][10:], ''
    old, damage = entry['itemid'].split(':')[1], entry['damage']
    if old == 'dye':
        new = DYE_ITEMS.get(damage, DYES[damage & 15] + '_dye')
    elif old == 'skull':
        new = SKULLS.get(damage, 'player_head')
    elif old == 'banner':
        new = DYES[damage & 15] + '_banner'
    elif old == 'stained_hardened_clay':
        new = DYES[15 - (damage & 15)] + '_terracotta'
    elif old == 'red_flower':
        new = FLOWERS.get(damage, 'poppy')
    elif old == 'double_plant':
        new = PLANTS.get(damage, 'sunflower')
    elif old == 'potion':
        new = 'splash_potion' if damage & 16384 else 'potion'
    else:
        new = OLD.get(old, old)
    return new, model[1] if model else ''


def skin(nbt):
    value = re.search(r'Value:"([^"]+)"', nbt)
    if not value:
        return ''
    text = base64.b64decode(value[1] + '=' * (-len(value[1]) % 4)).decode('utf8', 'replace')
    found = re.search(r'textures\.minecraft\.net/texture/([0-9a-f]+)', text)
    return found[1] if found else ''


def pet(item, name, lore, numbers):
    """Fills in the numbers of the highest level."""
    kind, _, rarity = item.rpartition(';')
    levels = numbers.get(kind, {}).get(RARITIES[int(rarity)], {}) if rarity.isdigit() and int(rarity) < len(RARITIES) else {}
    top = max((int(k) for k in levels if k.isdigit()), default=100)
    best = levels.get(str(top), {})

    def number(m):
        key = m[1]
        value = (best.get('otherNums') or [])[int(key)] if key.isdigit() and int(key) < len(best.get('otherNums') or []) \
            else best.get('statNums', {}).get(key)
        return '?' if value is None else f'{value:,.2f}'.rstrip('0').rstrip('.')
    return name.replace('{LVL}', str(top)), [re.sub(r'\{(\w+)\}', number, line).replace('+-', '-') for line in lore]


def group(item, name, lore, entry):
    if 'vanilla' in entry:
        return 'VANILLA'
    if entry['itemid'].endswith('enchanted_book'):
        return 'BOOK'
    if '[Lvl' in name:
        return 'PET'
    if '_GENERATOR_' in item:
        return 'MINION'
    if entry['itemid'].endswith(':potion'):
        return 'POTION'
    for line in reversed(lore):
        found = RARITY.search(plain(line))
        if found:
            kind = found[1].replace('DUNGEON', '').strip(' a')
            return kind if kind in PLACE else ''
    return ''


def order(name):
    """By name, without the symbols in front of it and the level behind it."""
    return re.sub(r' [ivxl]+$', '', re.sub(r'^[^a-z0-9]+', '', plain(name).lower()))


def level(item):
    found = re.search(r'[;_](\d+)$', item)
    return int(found[1]) if found else 0


def amount(text):
    """`ID:3` as `[ID, 3]`. IDs of old block kinds have a `-`, so the last `:` is always the amount."""
    item, _, n = text.rpartition(':')
    try:
        n = float(n)
    except ValueError:
        return [text, 1]
    return [item, int(n) if n == int(n) else n]


def many(value):
    return [amount(v) for v in (value if isinstance(value, list) else [value]) if v]


def recipe(owner, r):
    kind = r.get('type', 'crafting')
    out = r.get('overrideOutputId') or owner
    if kind == 'crafting':
        cells = [amount(r[c + n]) if r.get(c + n) else 0 for c in 'ABC' for n in '123']
        return {'t': 'craft', 'in': cells, 'out': [out, int(r.get('count') or 1)]} if any(cells) else None
    if kind == 'forge':
        return {'t': 'forge', 'in': many(r['inputs']), 'out': [out, int(r.get('count') or 1)], 's': int(r.get('duration') or 0)}
    if kind == 'npc_shop':
        return {'t': 'shop', 'in': many(r['cost']), 'out': amount(r['result']), 'by': owner}
    if kind == 'trade':
        return {'t': 'trade', 'in': many(r['cost']), 'out': amount(r['result'])}
    if kind == 'katgrade':
        coins = [['SKYBLOCK_COIN', int(r['coins'])]] if r.get('coins') else []
        return {'t': 'kat', 'in': [[r['input'], 1]] + many(r.get('items', [])) + coins, 'out': [r['output'], 1], 's': int(r.get('time') or 0)}
    if kind == 'drops':
        drops = [amount(d['id']) + [str(d.get('chance') or '')] for d in r.get('drops', []) if d.get('id')]
        return {'t': 'drops', 'by': owner, 'drops': drops} if drops else None
    return None


def main(path, target=OUT):
    z = zipfile.ZipFile(path)
    root = z.namelist()[0].split('/')[0]
    numbers = json.loads(z.read(f'{root}/constants/petnums.json'))
    families = json.loads(z.read(f'{root}/constants/parents.json'))
    parent = {child: head for head, children in families.items() for child in children}
    items, recipes, unknown = [], [], collections.Counter()
    for file in z.namelist():
        if not re.fullmatch(root + r'/items/[^/]+\.json', file):
            continue
        entry = json.loads(z.read(file))
        item, nbt, name, lore = entry['internalname'], entry['nbttag'], entry['displayname'], entry['lore']
        if '[Lvl' in name or '{' in name:
            name, lore = pet(item, name, lore, numbers)
        kind = group(item, name, lore, entry)
        base, model = picture(entry, nbt)
        made = {'id': item, 'name': name, 'lore': '\n'.join(lore), 'item': base}
        if kind == 'BOOK' and plain(name) == 'Enchanted Book':
            # They are all called the same, so the enchantment is the name.
            title = next((line for line in lore if line.startswith('§9') or line.startswith('§d§l')), None)
            made['name'] = title or name
        if model:
            made['model'] = model
        head = skin(nbt)
        if head and base == 'player_head':
            made['skin'] = head
        color = re.search(r'[{,]color:(\d+)', nbt)
        if color and base.startswith('leather_'):
            made['color'] = int(color[1])
        elif 'potion' in base:
            made['color'] = POTIONS.get(entry['damage'] & 15, 0x385DC6)
        if re.search(r'[{,]ench:\[', nbt):
            made['glint'] = 1
        if NOT_ITEMS.search(item):
            made['who'] = 1
        elif item in parent and (kind in ('BOOK', 'MINION', 'PET', 'RUNE', 'POTION') or item.startswith('STARRED_')):
            made['of'] = parent[item]
        if entry.get('crafttext'):
            made['need'] = entry['crafttext']
        items.append((PLACE[kind], order(made['name']), level(item), item, made))
        for r in ([entry['recipe']] if entry.get('recipe') else []) + entry.get('recipes', []):
            made_recipe = recipe(item, r)
            if made_recipe and made_recipe not in recipes[-60:]:
                recipes.append(made_recipe)
    known = {i[3] for i in items}
    for r in recipes:
        for part in [p for p in r.get('in', []) if p] + r.get('drops', []) + ([r['out']] if 'out' in r else []):
            if part[0] not in known:
                unknown[part[0]] += 1
    items = [i[4] for i in sorted(items, key=lambda i: i[:4])]
    if len(items) < 8000 or len(recipes) < 4000:
        sys.exit(f'only {len(items)} items and {len(recipes)} recipes, something is wrong')
    if os.path.exists(target):
        old = json.loads(gzip.open(target).read())
        if 'made' in old and old['items'] == items and old['recipes'] == recipes:
            print('nothing new')
            return
    # The time of the last change there. It has to come first, the mod only reads the start to compare two lists.
    made = calendar.timegm(z.infolist()[0].date_time + (0, 0, 0))
    data = json.dumps({'made': made, 'items': items, 'recipes': recipes}, ensure_ascii=False, separators=(',', ':')).encode()
    with open(target, 'wb') as raw, gzip.GzipFile(filename='', fileobj=raw, mode='wb', compresslevel=9, mtime=0) as f:
        f.write(data)
    print(len(items), 'items,', len(recipes), 'recipes,', len(data), 'bytes,', os.path.getsize(target), 'zipped')
    print('not known:', unknown.most_common(15), len(unknown))
    print('without a head:', sum(1 for i in items if i['item'] == 'player_head' and 'skin' not in i))
    listed = [i for i in items if 'who' not in i and 'of' not in i]
    print('in the list without a search:', len(listed), 'names twice:', collections.Counter(plain(i['name']) for i in listed).most_common(12))
    print('left in lore:', collections.Counter(m for i in items for m in re.findall(r'\{\w+\}|\?%', i['lore'])).most_common(5))
    print('item kinds:', ' '.join(sorted({i['item'] for i in items})))


if __name__ == '__main__':
    main(*sys.argv[1:])
