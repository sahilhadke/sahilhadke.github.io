// Everything to change for a giveaway. This file is public: first name only, never an address or the secret link.
const GIVEAWAY = {
  winner: "Friend", // the winner's first name

  // The five books the winner can choose from, in display order.
  // The cover is found from the isbn. To use another picture, add  cover: "https://..."  to that book.
  books: [
    { title: "Project Hail Mary", author: "Andy Weir", isbn: "9780593135204" },
    { title: "Sapiens", author: "Yuval Noah Harari", isbn: "9780099590088" },
    { title: "Before the Coffee Gets Cold", author: "Toshikazu Kawaguchi", isbn: "9781529029581" },
    { title: "The Dark Forest", author: "Liu Cixin", isbn: "9780765377081" },
    { title: "The Exorcist", author: "William Peter Blatty", isbn: "9780552166775" },
  ],
};
