/* Shared by the browser instrument and the independent CSV comparison. */
const CrookedShuffle = (() => {
  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a;
  }

  function decompose(destination) {
    const cycles = [];
    const route = new Array(destination.length);
    const offset = new Array(destination.length);
    let period = 1;
    for (let start = 0; start < destination.length; start++) {
      if (route[start] !== undefined) continue;
      const positions = [];
      let at = start;
      do {
        route[at] = cycles.length;
        offset[at] = positions.length;
        positions.push(at);
        at = destination[at];
      } while (at !== start);
      cycles.push(positions);
      period = period / gcd(period, positions.length) * positions.length;
    }
    return { destination, cycles, route, offset, period };
  }

  function fromDeck(deck) {
    const destination = new Array(deck.length);
    deck.forEach((card, slot) => { destination[card] = slot; });
    return decompose(destination);
  }

  function machine(size, firstSlot) {
    if (!Number.isInteger(size) || size < 4 || size > 256 || size % 2 !== 0 ||
        !Number.isInteger(firstSlot) || firstSlot < 1 || firstSlot >= size) {
      throw new RangeError("Choose an even deck of 4–256 cards and an adjacent pair inside it.");
    }
    const deck = [];
    for (let i = 0; i < size / 2; i++) deck.push(i, i + size / 2);
    const clean = fromDeck(deck);
    const a = firstSlot - 1;
    const b = firstSlot;
    [deck[a], deck[b]] = [deck[b], deck[a]];
    const faulty = fromDeck(deck);
    function touchedRoutes(map) {
      const ids = [...new Set([map.route[a], map.route[b]])];
      return ids.map(id => map.cycles[id].length).sort((left, right) => left - right);
    }
    return { size, firstSlot, clean, faulty, before: touchedRoutes(clean), after: touchedRoutes(faulty) };
  }

  function advance(map, slot, steps) {
    const path = map.cycles[map.route[slot]];
    return path[(map.offset[slot] + steps % path.length) % path.length];
  }

  function positionAt(model, mode, card, pass) {
    if (mode === "once" && pass > 0) {
      return advance(model.clean, model.faulty.destination[card], pass - 1);
    }
    return advance(mode === "perfect" ? model.clean : model.faulty, card, pass);
  }

  function deckAt(model, mode, pass) {
    const deck = new Array(model.size);
    for (let card = 0; card < model.size; card++) deck[positionAt(model, mode, card, pass)] = card;
    return deck;
  }

  function firstReturn(model, mode) {
    if (mode === "perfect") return model.clean.period;
    if (mode === "every") return model.faulty.period;
    return model.size === 4 && model.firstSlot === 2 ? 1 : null;
  }

  return { machine, deckAt, positionAt, firstReturn };
})();

if (typeof module !== "undefined" && module.exports) module.exports = CrookedShuffle;
