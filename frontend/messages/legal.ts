import type { Locale } from "@/lib/i18n/config";

/** A paragraph, or a list of points. `**` around words makes them bold. */
type Block = string | string[];

export interface LegalSection {
  /** The address of the section. "meeting-safely" is linked from the footer, so it must stay. */
  id: string;
  title: string;
  body: Block[];
}

interface LegalText {
  updated: string;
  intro: string;
  sections: LegalSection[];
}

/**
 * The legal texts. Only the pages that show them read this file, so it never travels to a browser with the other texts.
 * A change in one language is a change in both, and it needs a new date.
 */
export const LEGAL: Record<"terms" | "privacy", Record<Locale, LegalText>> = {
  terms: {
    en: {
      updated: "2 January 2027",
      intro:
        "KenaBecha JU is a marketplace run by and for Jahangirnagar University students. By creating an account you agree to these terms. If you do not agree, please do not use the service.",
      sections: [
        {
          id: "who",
          title: "Who can use it",
          body: [
            "Accounts are for current JU students. Register with your university email, or with another one and your registration number, department and hall. What you give has to be accurate, and everybody who sells gives a phone number. Accounts that misrepresent who they belong to may be suspended.",
          ],
        },
        {
          id: "your-trades",
          title: "We are not a party to your trades",
          body: [
            "**KenaBecha JU does not process payments, hold funds, ship items, or guarantee any listing.** Every trade is a private arrangement between a buyer and a seller. We provide the listing and the chat; the money and the goods change hands directly between you. That means we cannot refund you, reverse a payment, or recover an item on your behalf.",
          ],
        },
        {
          id: "meeting-safely",
          title: "Meeting safely",
          body: [
            [
              "Meet in busy, public places on campus during daylight where you can.",
              "Inspect an item fully before paying for it.",
              "Be wary of anyone who pressures you to pay in advance or to move off-platform.",
              "Tell someone where you are going for a handover.",
            ],
          ],
        },
        {
          id: "not-allowed",
          title: "What you may not list",
          body: [
            [
              "Anything illegal under Bangladeshi law, or banned by university regulations.",
              "Weapons, drugs, alcohol, tobacco, and prescription medicines.",
              "Counterfeit goods, stolen property, or pirated material.",
              "Exam papers, assignments, or any other academic-integrity violation.",
              "Live animals, adult content, and anything requiring a licence you do not hold.",
              "Listings you do not own or have no right to sell.",
            ],
          ],
        },
        {
          id: "your-content",
          title: "Your content",
          body: [
            "You keep ownership of the text and photos you upload. By posting them you give us permission to display them on the site so your listing can be found. You are responsible for making sure you have the right to post what you post.",
          ],
        },
        {
          id: "conduct",
          title: "Conduct",
          body: [
            "No harassment, threats, spam, scams, or impersonation. Do not scrape the site or attempt to break its security. Report anything that breaks these rules using the Report button on the listing, shop or profile in question.",
          ],
        },
        {
          id: "moderation",
          title: "Moderation",
          body: [
            "Administrators may remove a listing or shop, or suspend an account, when these terms are broken. Where it is practical we will say why. Listings stay online until their owner takes them down.",
          ],
        },
        {
          id: "availability",
          title: "Availability",
          body: [
            "The service is provided as-is. It is a student project and may be unavailable, lose data, or change without notice. To the extent the law allows, we are not liable for losses arising from your use of it or from any trade you make through it.",
          ],
        },
        {
          id: "changes",
          title: "Changes",
          body: [
            "We may update these terms. Continuing to use the service after a change means you accept the updated version.",
          ],
        },
        {
          id: "contact",
          title: "Contact",
          body: [
            "Questions about these terms, or a report that needs a human: use the Report button, or see the Privacy tab for how we handle your data.",
          ],
        },
      ],
    },
    bn: {
      updated: "২ জানুয়ারি ২০২৭",
      intro:
        "কেনাবেচা জাবি একটি মার্কেটপ্লেস, যা জাহাঙ্গীরনগর বিশ্ববিদ্যালয়ের শিক্ষার্থীরা চালান, শিক্ষার্থীদের জন্যই। অ্যাকাউন্ট খুললে আপনি এই শর্তগুলো মেনে নিচ্ছেন। রাজি না হলে অনুগ্রহ করে সেবাটি ব্যবহার করবেন না।",
      sections: [
        {
          id: "who",
          title: "কারা ব্যবহার করতে পারবেন",
          body: [
            "অ্যাকাউন্ট শুধু জাবির বর্তমান শিক্ষার্থীদের জন্য। বিশ্ববিদ্যালয়ের ইমেইল দিয়ে নিবন্ধন করুন, অথবা অন্য ইমেইলের সঙ্গে রেজিস্ট্রেশন নম্বর, বিভাগ ও হল দিন। তথ্য সঠিক হতে হবে, আর বিক্রি করতে হলে ফোন নম্বর দিতে হবে। কেউ অন্যের পরিচয়ে অ্যাকাউন্ট খুললে তা স্থগিত করা হতে পারে।",
          ],
        },
        {
          id: "your-trades",
          title: "আপনাদের লেনদেনে আমরা কোনো পক্ষ নই",
          body: [
            "**কেনাবেচা জাবি পেমেন্ট নেয় না, টাকা জমা রাখে না, পণ্য পাঠায় না এবং কোনো পণ্যের নিশ্চয়তা দেয় না।** প্রতিটি লেনদেন ক্রেতা ও বিক্রেতার নিজেদের মধ্যকার ব্যাপার। আমরা দিই পণ্যের পাতা আর চ্যাট; টাকা ও পণ্য সরাসরি আপনাদের মধ্যে হাতবদল হয়। তাই আমরা টাকা ফেরত দিতে, পেমেন্ট বাতিল করতে বা আপনার হয়ে কোনো জিনিস উদ্ধার করতে পারি না।",
          ],
        },
        {
          id: "meeting-safely",
          title: "নিরাপদে দেখা করুন",
          body: [
            [
              "সম্ভব হলে দিনের আলোয়, ক্যাম্পাসের ব্যস্ত ও খোলা জায়গায় দেখা করুন।",
              "টাকা দেওয়ার আগে জিনিসটি ভালোভাবে দেখে নিন।",
              "কেউ আগাম টাকা চাইলে বা সাইটের বাইরে কথা বলতে চাপ দিলে সতর্ক থাকুন।",
              "কোথায় যাচ্ছেন, পরিচিত কাউকে জানিয়ে যান।",
            ],
          ],
        },
        {
          id: "not-allowed",
          title: "যা বিক্রি করা যাবে না",
          body: [
            [
              "বাংলাদেশের আইনে অবৈধ বা বিশ্ববিদ্যালয়ের নিয়মে নিষিদ্ধ যেকোনো কিছু।",
              "অস্ত্র, মাদক, অ্যালকোহল, তামাক এবং প্রেসক্রিপশনের ওষুধ।",
              "নকল পণ্য, চুরি করা জিনিস বা পাইরেটেড কনটেন্ট।",
              "পরীক্ষার প্রশ্ন, অ্যাসাইনমেন্ট বা পড়াশোনায় অসততার যেকোনো উপকরণ।",
              "জীবন্ত প্রাণী, প্রাপ্তবয়স্কদের কনটেন্ট এবং লাইসেন্স লাগে কিন্তু আপনার নেই এমন যেকোনো কিছু।",
              "যা আপনার নিজের নয় বা বিক্রি করার অধিকার আপনার নেই।",
            ],
          ],
        },
        {
          id: "your-content",
          title: "আপনার লেখা ও ছবি",
          body: [
            "আপনার আপলোড করা লেখা ও ছবির মালিক আপনিই থাকেন। পোস্ট করার মাধ্যমে আপনি আমাদের সেগুলো সাইটে দেখানোর অনুমতি দিচ্ছেন, যাতে অন্যরা আপনার পণ্য খুঁজে পান। যা পোস্ট করছেন তা পোস্ট করার অধিকার আপনার আছে কি না, সেটি নিশ্চিত করার দায়িত্ব আপনার।",
          ],
        },
        {
          id: "conduct",
          title: "আচরণ",
          body: [
            "হয়রানি, হুমকি, স্প্যাম, প্রতারণা বা অন্যের পরিচয় ব্যবহার করা যাবে না। স্বয়ংক্রিয়ভাবে সাইটের তথ্য সংগ্রহ বা নিরাপত্তা ভাঙার চেষ্টা করবেন না। কেউ নিয়ম ভাঙলে সংশ্লিষ্ট পণ্য, দোকান বা প্রোফাইলের রিপোর্ট বাটন দিয়ে জানান।",
          ],
        },
        {
          id: "moderation",
          title: "মডারেশন",
          body: [
            "শর্ত ভাঙলে অ্যাডমিনরা পণ্য বা দোকান সরিয়ে দিতে কিংবা অ্যাকাউন্ট স্থগিত করতে পারেন। সম্ভব হলে কারণটি জানানো হবে। মালিক না সরানো পর্যন্ত পণ্য সাইটে থাকে।",
          ],
        },
        {
          id: "availability",
          title: "সেবা চালু থাকা",
          body: [
            "সেবাটি যেমন আছে তেমনই দেওয়া হয়। এটি শিক্ষার্থীদের একটি প্রকল্প; আগাম না জানিয়েই এটি বন্ধ থাকতে, তথ্য হারাতে বা বদলে যেতে পারে। আইন যতটুকু অনুমতি দেয়, এই সেবা ব্যবহার বা এর মাধ্যমে করা কোনো লেনদেনের ক্ষতির জন্য আমরা দায়ী নই।",
          ],
        },
        {
          id: "changes",
          title: "পরিবর্তন",
          body: ["আমরা এই শর্তগুলো হালনাগাদ করতে পারি। পরিবর্তনের পরও সেবাটি ব্যবহার করলে ধরে নেওয়া হবে আপনি নতুন শর্ত মেনে নিয়েছেন।"],
        },
        {
          id: "contact",
          title: "যোগাযোগ",
          body: [
            "শর্ত নিয়ে প্রশ্ন থাকলে বা কারও সঙ্গে কথা বলার দরকার হলে রিপোর্ট বাটন ব্যবহার করুন। আপনার তথ্য আমরা কীভাবে রাখি, তা গোপনীয়তা ট্যাবে দেখুন।",
          ],
        },
      ],
    },
  },

  privacy: {
    en: {
      updated: "2 January 2027",
      intro:
        "This explains what KenaBecha JU collects, why, and what you can do about it. It reflects what the software actually does.",
      sections: [
        {
          id: "what-we-collect",
          title: "What we collect",
          body: [
            [
              "**Account details:** name, university email, password (stored only as a hash, never in readable form), and optionally a photo, bio, phone and WhatsApp number.",
              "**Student verification:** registration number, hall, session, department and batch, used to confirm you are a JU student. We read your registration number, session, batch and department from a @juniv.edu email. Accounts from before January 2027 may also have a student ID.",
              "**Your activity:** listings, shops, ratings and reports you create, and your messages with their photos and voice recordings. The microphone is only on while you record one.",
              "**Listing views:** so sellers can see how a listing is performing. Views are counted once per viewer per day. For signed-out visitors this uses a salted hash of IP address and browser, which cannot be reversed to identify a person or confirm that a given address viewed a given listing.",
              "**Visits:** that somebody was on the website on a day, so that we know how many people come. We keep a salted hash, made from your account or from IP address and browser, and not which pages you opened. Without a login it is the same hash as for listing views, so that one person is not counted as two.",
              "**Session data:** login tokens, and the IP and browser attached to a session so you can spot unfamiliar logins.",
              "**Phones with our app:** the address that Google gives the phone for notifications, the language of the app, and whether you want news. We keep this also when nobody is logged in. Then it is not connected to any name.",
            ],
          ],
        },
        {
          id: "who-can-see",
          title: "What other people can see",
          body: [
            "Your name, photo, bio, department, hall, session, batch, ratings and active listings are visible on your public profile. **Your phone and WhatsApp numbers are shown** so buyers can contact you. Leave them blank if you would rather only be reached through chat. Your password is never visible to anyone, including administrators.",
            "Reviews you leave are public. Reports you file are visible only to administrators, not to the person you reported.",
            "Administrators can see your account details, what you sell, your reviews and reports, how many chats you have, whether you are online and when you were last here. They use it to help people and to keep the marketplace safe. The admin panel does not show what you write in your chats.",
          ],
        },
        {
          id: "why",
          title: "Why we use it",
          body: [
            "To run your account, show your listings to buyers, deliver messages and notifications, count views for sellers, keep the marketplace free of scams and abuse, and email you about your account (verification, password resets, and messages you missed while offline). We also send news and offers of KenaBecha to phones with the app. You can switch them off in the app, and still get your messages. We count how many people open them, but not who.",
          ],
        },
        {
          id: "what-we-do-not-do",
          title: "What we do not do",
          body: [
            [
              "We do not sell your data.",
              "We do not run advertising or third-party ad trackers.",
              "We do not process payments, so we never see your financial details.",
            ],
          ],
        },
        {
          id: "cookies",
          title: "Cookies",
          body: [
            "We use cookies only to keep you signed in and to remember your language and theme. There are no analytics or advertising cookies.",
          ],
        },
        {
          id: "how-long",
          title: "How long we keep it",
          body: [
            "Account data is kept while your account exists. Deleted listings and shops are retained in a deactivated state so that past conversations and ratings still make sense. When you delete your account, your name, contact and JU details, photo, listing photos, saved items and notifications are deleted at once. Messages, photos in chats and ratings stay without your name, because they also belong to the other person. Our log of staff actions keeps the email address it was about, and backups may hold older data until they are replaced. Login sessions expire, and are revoked immediately when you log out.",
          ],
        },
        {
          id: "your-choices",
          title: "Your choices",
          body: [
            [
              "Edit or remove your bio, photo, phone and WhatsApp number at any time from your profile.",
              "Delete your listings and shops at any time.",
              "Delete your account yourself: log in, open Settings, and choose \"Delete my account\" at the end of the page.",
            ],
          ],
        },
        {
          id: "security",
          title: "Security",
          body: [
            "Passwords are hashed, sessions use HTTP-only cookies, and uploads are validated by inspecting the actual file contents rather than trusting the filename. No system is perfectly secure, so use a password you do not reuse elsewhere.",
          ],
        },
        {
          id: "contact",
          title: "Contact",
          body: ["For anything about your data, use the Report button or contact an administrator."],
        },
      ],
    },
    bn: {
      updated: "২ জানুয়ারি ২০২৭",
      intro:
        "কেনাবেচা জাবি কোন তথ্য নেয়, কেন নেয় এবং আপনি এ ব্যাপারে কী করতে পারেন, এখানে তা বলা আছে। সফটওয়্যারটি আসলে যা করে, এখানে ঠিক তা-ই লেখা।",
      sections: [
        {
          id: "what-we-collect",
          title: "আমরা যা সংগ্রহ করি",
          body: [
            [
              "**অ্যাকাউন্টের তথ্য:** নাম, বিশ্ববিদ্যালয়ের ইমেইল, পাসওয়ার্ড (শুধু হ্যাশ হিসেবে রাখা হয়, কখনো পড়ার মতো করে নয়), আর আপনি চাইলে ছবি, পরিচিতি, ফোন ও হোয়াটসঅ্যাপ নম্বর।",
              "**শিক্ষার্থী যাচাই:** রেজিস্ট্রেশন নম্বর, হল, সেশন, বিভাগ ও ব্যাচ। আপনি জাবির শিক্ষার্থী কি না, তা নিশ্চিত করতে এগুলো লাগে। @juniv.edu ইমেইল থেকে আমরা রেজিস্ট্রেশন নম্বর, সেশন, ব্যাচ ও বিভাগ পড়ে নিই। ২০২৭ সালের জানুয়ারির আগের অ্যাকাউন্টে স্টুডেন্ট আইডিও থাকতে পারে।",
              "**আপনার কার্যক্রম:** আপনার তৈরি পণ্য, দোকান, রেটিং ও রিপোর্ট, আর মেসেজ ও তার সাথের ছবি ও ভয়েস রেকর্ডিং। ভয়েস মেসেজ রেকর্ড করার সময় ছাড়া মাইক্রোফোন বন্ধ থাকে।",
              "**পণ্য দেখার সংখ্যা:** যাতে বিক্রেতা বুঝতে পারেন পণ্যটি কতজন দেখছেন। একজন দর্শক দিনে একবারই গোনা হয়। লগইন না করা দর্শকের ক্ষেত্রে আইপি ঠিকানা ও ব্রাউজারের একটি সল্টেড হ্যাশ ব্যবহার করা হয়, যা থেকে কোনো ব্যক্তিকে চেনা যায় না, কোন ঠিকানা থেকে কোন পণ্য দেখা হয়েছে তাও জানা যায় না।",
              "**ভিজিট:** কোন দিন কতজন ওয়েবসাইটে এসেছেন, তা জানতে। আপনার অ্যাকাউন্ট অথবা আইপি ঠিকানা ও ব্রাউজার থেকে বানানো একটি সল্টেড হ্যাশ রাখা হয়। কোন কোন পেজ খুলেছেন, তা রাখা হয় না। লগইন না থাকলে পণ্য দেখার হিসাবেও এই একই হ্যাশ থাকে, যাতে একজন মানুষ দুজন হিসেবে গোনা না হন।",
              "**সেশনের তথ্য:** লগইন টোকেন এবং সেশনের আইপি ও ব্রাউজার, যাতে অচেনা লগইন আপনার চোখে পড়ে।",
              "**অ্যাপ আছে এমন ফোন:** নোটিফিকেশনের জন্য Google ফোনটিকে যে ঠিকানা দেয়, অ্যাপের ভাষা, এবং আপনি খবর চান কি না। কেউ লগইন করা না থাকলেও এটুকু রাখা হয়। তখন তা কোনো নামের সঙ্গে যুক্ত থাকে না।",
            ],
          ],
        },
        {
          id: "who-can-see",
          title: "অন্যরা যা দেখতে পান",
          body: [
            "আপনার নাম, ছবি, পরিচিতি, বিভাগ, হল, সেশন, ব্যাচ, রেটিং ও সক্রিয় পণ্য আপনার পাবলিক প্রোফাইলে দেখা যায়। **আপনার ফোন ও হোয়াটসঅ্যাপ নম্বর দেখানো হয়**, যাতে ক্রেতারা যোগাযোগ করতে পারেন। শুধু চ্যাটে কথা বলতে চাইলে নম্বরের ঘর খালি রাখুন। আপনার পাসওয়ার্ড কেউ কখনো দেখতে পান না, অ্যাডমিনরাও না।",
            "আপনার দেওয়া রিভিউ সবাই দেখতে পান। আপনার করা রিপোর্ট শুধু অ্যাডমিনরা দেখেন, যার বিরুদ্ধে রিপোর্ট করেছেন তিনি নন।",
            "অ্যাডমিনরা আপনার অ্যাকাউন্টের তথ্য, আপনি কী বিক্রি করেন, আপনার রিভিউ ও রিপোর্ট, কতগুলো চ্যাট আছে, এখন অনলাইনে আছেন কি না এবং শেষ কবে এসেছেন, তা দেখতে পারেন। মানুষকে সাহায্য করতে এবং মার্কেটপ্লেস নিরাপদ রাখতে এটি কাজে লাগে। চ্যাটে আপনি কী লেখেন, অ্যাডমিন প্যানেল তা দেখায় না।",
          ],
        },
        {
          id: "why",
          title: "কেন ব্যবহার করি",
          body: [
            "আপনার অ্যাকাউন্ট চালাতে, ক্রেতাদের আপনার পণ্য দেখাতে, মেসেজ ও নোটিফিকেশন পৌঁছে দিতে, বিক্রেতার জন্য দেখার সংখ্যা গুনতে, মার্কেটপ্লেসকে প্রতারণা ও অপব্যবহার থেকে মুক্ত রাখতে এবং অ্যাকাউন্ট সম্পর্কে আপনাকে ইমেইল করতে (যাচাই, পাসওয়ার্ড রিসেট এবং অফলাইনে থাকার সময় আসা মেসেজ)। অ্যাপ আছে এমন ফোনে আমরা KenaBecha-র খবর ও অফারও পাঠাই। অ্যাপেই তা বন্ধ করা যায়, আপনার মেসেজ তখনও আসবে। কতজন এগুলো খোলেন তা আমরা গুনি, কে খুলেছেন তা নয়।",
          ],
        },
        {
          id: "what-we-do-not-do",
          title: "যা আমরা করি না",
          body: [
            [
              "আমরা আপনার তথ্য বিক্রি করি না।",
              "আমরা বিজ্ঞাপন বা অন্য কোনো প্রতিষ্ঠানের ট্র্যাকার চালাই না।",
              "আমরা পেমেন্ট নিই না, তাই আপনার আর্থিক তথ্য কখনো আমাদের কাছে আসে না।",
            ],
          ],
        },
        {
          id: "cookies",
          title: "কুকি",
          body: [
            "কুকি শুধু আপনাকে লগইন রাখতে এবং আপনার ভাষা ও থিম মনে রাখতে ব্যবহার করা হয়। বিশ্লেষণ বা বিজ্ঞাপনের কোনো কুকি নেই।",
          ],
        },
        {
          id: "how-long",
          title: "কত দিন রাখি",
          body: [
            "যত দিন আপনার অ্যাকাউন্ট আছে, তত দিন এর তথ্য রাখা হয়। মুছে ফেলা পণ্য ও দোকান নিষ্ক্রিয় অবস্থায় থেকে যায়, যাতে পুরোনো কথোপকথন ও রেটিং বোঝা যায়। অ্যাকাউন্ট মুছলে আপনার নাম, যোগাযোগ ও জাবির তথ্য, ছবি, পণ্যের ছবি, সেভ করা পণ্য ও নোটিফিকেশন সঙ্গে সঙ্গে মুছে যায়। আপনার মেসেজ, চ্যাটের ছবি ও রেটিং নাম ছাড়া থেকে যায়, কারণ সেগুলো অন্য ব্যক্তিরও। অ্যাডমিনদের কাজের তালিকায় সংশ্লিষ্ট ইমেইল ঠিকানা থেকে যায়, আর ব্যাকআপে পুরোনো তথ্য থাকতে পারে, যত দিন না নতুন ব্যাকআপ তার জায়গা নেয়। লগইন সেশনের মেয়াদ একসময় শেষ হয়, আর লগআউট করলে তা সঙ্গে সঙ্গে বাতিল হয়।",
          ],
        },
        {
          id: "your-choices",
          title: "আপনি যা করতে পারেন",
          body: [
            [
              "প্রোফাইল থেকে যেকোনো সময় আপনার পরিচিতি, ছবি, ফোন ও হোয়াটসঅ্যাপ নম্বর বদলাতে বা মুছতে পারেন।",
              "যেকোনো সময় আপনার পণ্য ও দোকান মুছে ফেলতে পারেন।",
              "নিজেই আপনার অ্যাকাউন্ট মুছতে পারেন: লগইন করে সেটিংস খুলুন, পাতার শেষে “আমার অ্যাকাউন্ট মুছুন” বেছে নিন।",
            ],
          ],
        },
        {
          id: "security",
          title: "নিরাপত্তা",
          body: [
            "পাসওয়ার্ড হ্যাশ করে রাখা হয়, সেশনে HTTP-only কুকি ব্যবহার করা হয় এবং আপলোড করা ফাইলের নাম নয়, ভেতরের তথ্য দেখে যাচাই করা হয়। কোনো ব্যবস্থাই পুরোপুরি নিরাপদ নয়, তাই এমন পাসওয়ার্ড দিন যা আর কোথাও ব্যবহার করেন না।",
          ],
        },
        {
          id: "contact",
          title: "যোগাযোগ",
          body: ["আপনার তথ্য নিয়ে যেকোনো প্রয়োজনে বা মুছে ফেলার অনুরোধ করতে রিপোর্ট বাটন ব্যবহার করুন অথবা কোনো অ্যাডমিনের সঙ্গে যোগাযোগ করুন।"],
        },
      ],
    },
  },
};
