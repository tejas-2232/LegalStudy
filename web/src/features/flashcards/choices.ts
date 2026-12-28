// Each entry starts with the correct option, then three incorrect alternatives.
const answers: Record<string, readonly [string, string, string, string]> = {
  "L101-01": [
    "Buying is preparation. Trying to force the lock could be an attempt.",
    "Buying is an attempt. Trying to force the lock completes the theft.",
    "Both acts are preparation because A did not enter the shop.",
    "Both acts complete the offence because A intended to steal.",
  ],
  "L101-02": [
    "Yes. Moving the phone to take it dishonestly can complete theft.",
    "No. Theft is complete only once B discovers the phone is missing.",
    "No. A must leave the room with the phone.",
    "No. A must sell or use the phone first.",
  ],
  "L101-03": [
    "Instigation, conspiracy with an act or illegal omission, and intentional aid.",
    "Knowledge of an offence, silence after it, and association with the offender.",
    "Mere agreement, presence at the scene, and accidental assistance.",
    "Intention, preparation, and completion of the offence.",
  ],
  "L102-01": [
    "The pronouncement is void and illegal, and the marriage continues.",
    "The marriage ends as soon as the pronouncement is made.",
    "The marriage ends after a waiting period without any other step.",
    "The pronouncement is valid if made electronically.",
  ],
  "L102-02": [
    "Yes. Two years of neglect or failure to provide maintenance is a ground for a decree.",
    "Yes. The marriage dissolves automatically on the second anniversary.",
    "No. She must first show the husband was absent for four years.",
    "No. Maintenance cannot be a ground for dissolution under the Act.",
  ],
  "L102-03": [
    "The testator signs or directs a signature, and at least two witnesses attest.",
    "The testator and one witness sign, and no further attestation is required.",
    "Two witnesses can attest without witnessing the signature or receiving acknowledgment.",
    "Registration alone can replace signatures and attestation.",
  ],
  "L103-01": [
    "Article 32 enforces fundamental rights. Article 226 also extends to other purposes.",
    "Article 32 extends to all legal rights. Article 226 covers only fundamental rights.",
    "Both provisions are limited to enforcing fundamental rights.",
    "Article 226 can be used only after applying under Article 32.",
  ],
  "L103-02": [
    "Is there an intelligible distinction, and does it have a rational link to the law’s objective?",
    "Does the law treat every person identically, and has everyone consented to it?",
    "Was the law passed unanimously, and is the classification permanent?",
    "Does the classification save public money, and is it used in other states?",
  ],
  "L103-03": [
    "Courts cannot enforce a Directive Principle on its own. The State must apply the principles in making laws.",
    "Courts enforce each Directive Principle in the same way as a fundamental right.",
    "Courts alone must apply Directive Principles, and legislatures can disregard them.",
    "The State’s duty applies only if a court first issues a writ.",
  ],
  "L104-01": [
    "No. B introduced a new condition, so the acceptance is qualified.",
    "Yes. B used the words ‘I accept’.",
    "Yes. Delivery is always implied in a sale of goods.",
    "No. An offer to sell a desk can only be accepted in writing.",
  ],
  "L104-02": [
    "From the minor’s property.",
    "From the minor personally as an ordinary contractual debt.",
    "From the minor’s parents in every case.",
    "From the government if the minor cannot pay.",
  ],
  "L104-03": [
    "Loss arising naturally from the breach or known by both parties as likely when they contracted.",
    "Every loss following the breach, including remote and indirect loss.",
    "Only loss the injured party describes after the breach.",
    "Only loss calculated and agreed on before the contract was made.",
  ],
  "L105-01": [
    "Compensation to people harmed and the cost of restoring the environment.",
    "Only the cost of investigating the pollution.",
    "Only a fixed fine payable to the regulator.",
    "Only compensation to injured people, with restoration paid for by the State.",
  ],
  "L105-02": [
    "Article 48A addresses the State. Article 51A(g) sets out a duty of citizens.",
    "Article 48A addresses citizens. Article 51A(g) addresses the State.",
    "Both provisions address only the State.",
    "Both provisions address only pollution control boards.",
  ],
  "L105-03": [
    "Enjoyment of pollution-free water and air for full enjoyment of life.",
    "A right to own all water sources near one’s home.",
    "An unrestricted right to build on protected land.",
    "A right to prevent any industrial activity regardless of its effects.",
  ],
  "L101-04": [
    "A good-faith mistake of fact about circumstances that legally require the act.",
    "A mistake about what the law requires, even when the facts are known.",
    "Any mistake made honestly, including ignorance of the law.",
    "A mistake of fact qualifies only if the act caused no harm.",
  ],
  "L101-05": [
    "It is not an offence.",
    "It is an offence, but the sentence is always reduced.",
    "It is excused only if the person acting is a police officer.",
    "It is an offence unless the other person agreed to the act.",
  ],
  "L102-04": [
    "Two, apart from the priest.",
    "One, apart from the priest.",
    "Three, apart from the priest.",
    "None, if the priest officiates.",
  ],
  "L102-05": [
    "The Magistrate.",
    "The husband alone.",
    "The marriage registrar.",
    "The police officer investigating the complaint.",
  ],
  "L103-04": [
    "Article 19(2).",
    "Article 19(3).",
    "Article 19(5).",
    "Article 19(6).",
  ],
  "L103-05": ["Article 23.", "Article 21A.", "Article 24.", "Article 29."],
  "L104-04": [
    "No. Consent caused by undue influence is not free.",
    "Yes, as long as the agreement is in writing.",
    "Yes, because section 14 applies only to fraud.",
    "Yes, if both parties are legally competent to contract.",
  ],
  "L104-05": [
    "The contract to do the act becomes void when the act becomes unlawful.",
    "The parties must perform because the act was lawful when they contracted.",
    "The contract is treated as unlawful from the day it was made.",
    "The contract is enforceable unless both parties agree to cancel it.",
  ],
  "L105-04": [
    "Yes, if the concentration may be or tends to be injurious to the environment.",
    "Yes, but only if it produces visible smoke.",
    "No. The definition covers solids and liquids only.",
    "No. It covers gases only after they become liquids.",
  ],
  "L105-05": [
    "The Central Pollution Control Board.",
    "A municipal corporation.",
    "The National Green Tribunal.",
    "The National Biodiversity Authority.",
  ],
};

export function choicesFor(cardId: string, index: number) {
  const options = answers[cardId];
  if (!options) throw new Error("Missing flashcard choices for " + cardId);
  const choices = options.map((text, position) => ({
    text,
    correct: position === 0,
  }));
  const offset = index % choices.length;
  return [...choices.slice(offset), ...choices.slice(0, offset)];
}
