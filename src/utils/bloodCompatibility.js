export const groups = "A+ A- B+ B- AB+ AB- O+ O-".split(" ");
export const compatible = (g) =>
  [
    "A+ A- O+ O-",
    "A- O-",
    "B+ B- O+ O-",
    "B- O-",
    "AB+ AB- A+ A- B+ B- O+ O-",
    "AB- A- B- O-",
    "O+ O-",
    "O-",
  ][groups.indexOf(g)].split(" ");
