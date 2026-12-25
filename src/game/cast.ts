/** What the case file says about each regular. Only things anyone could see or already know. */
export interface Regular { id: string; name: string; kind: string; blurb: string; height: "Short" | "Tall"; hands: string; known: string }

export const CAST: Regular[] = [
  { id: "gerald", name: "Gerald", kind: "Frog", blurb: "Worries about things that have not happened yet.", height: "Short", hands: "Webbed", known: "Dripping, then mopping, then dripping" },
  { id: "margot", name: "Margot", kind: "Duck", blurb: "Has standards. You do not meet them.", height: "Short", hands: "Wings", known: "Pearls and complaints" },
  { id: "odette", name: "Odette", kind: "Flamingo", blurb: "All the kitchen's a stage.", height: "Tall", hands: "Wings", known: "One-bird shows. Shedding" },
  { id: "bruno", name: "Bruno", kind: "Bear", blurb: "Looks after everyone.", height: "Tall", hands: "Big paws", known: "Bread, and asking if you've eaten" },
  { id: "pip", name: "Pip", kind: "Mouse", blurb: "Already knew you were going to read this.", height: "Short", hands: "Tiny paws", known: "Buttons, gossip, small spaces" },
  { id: "colin", name: "Colin", kind: "Goat", blurb: "Would like to be left alone.", height: "Tall", hands: "Hooves", known: "Eating paper. Getting blamed" },
];
export const nameOf = (id: string) => CAST.find((c) => c.id === id)!.name;
