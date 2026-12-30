// Poster aur profile photo database mein data-URL (base64) ki shakal mein hoti hain.
// List ke response mein poori base64 bhejne ki jagah chhota URL bhejte hain, aur image yahan se alag milti hai.
var crypto = require("crypto");
var h = require("./helpers");

var DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,/;

function origin(req) {
  return req.protocol + "://" + req.get("host");
}

// data-URL ko chhote URL se badalta hai (?v=... badalne par browser nayi image uthata hai)
function imageUrl(req, kind, id, value) {
  if (!value || !id || !DATA_URL.test(value)) return value || "";
  var v = crypto.createHash("md5").update(value).digest("hex").slice(0, 8);
  return origin(req) + "/img/" + kind + "/" + id + "?v=" + v;
}

// GET /img/expo/:id  -> approved expo ka poster
// GET /img/user/:id  -> sirf approved exhibitor ki photo (baqi users ki photo public nahi)
async function serveImage(req, res) {
  var kind = req.params.kind;
  var id = req.params.id;
  if ((kind !== "expo" && kind !== "user") || !h.isId(id)) return res.status(404).end();
  var db = await h.ConnectToDb();
  var oid = new h.ObjectId(id);
  var value = "";
  if (kind === "expo") {
    var e = await db.collection("expos").findOne({ "_id": oid, "status": "approved" }, { "projection": { "poster": 1 } });
    value = e && e.poster;
  } else {
    var ex = await db.collection("exhibitors").findOne({ "userid": oid, "status": "approved" }, { "projection": { "_id": 1 } });
    var u = ex ? await db.collection("users").findOne({ "_id": oid }, { "projection": { "photo": 1 } }) : null;
    value = u && u.photo;
  }
  var m = DATA_URL.exec(value || "");
  if (!m) return res.status(404).end();
  res.set({
    "Content-Type": m[1],
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cross-Origin-Resource-Policy": "cross-origin"
  });
  res.send(Buffer.from(String(value).slice(m[0].length), "base64"));
}

module.exports = { imageUrl, serveImage };
