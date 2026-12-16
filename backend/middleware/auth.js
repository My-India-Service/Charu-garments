import jwt from "jsonwebtoken";

const authUser = async (req, res, next) => {
  const { token } = req.headers;

  if (!token) {
    return res.json({ success: false, message: "Not Authorized Login Again" });
  }

  try {
    const token_decode = jwt.verify(token, process.env.JWT_SECRET);

    // Customer tokens are objects: { id }. Admin tokens are a raw string
    // (email+password) and must not be used for store checkout.
    const userId = String(
      (token_decode && typeof token_decode === "object"
        ? token_decode.id || token_decode._id
        : "") || "",
    ).trim();

    if (!userId) {
      return res.json({
        success: false,
        message: "Not Authorized Login Again",
      });
    }

    req.userId = userId;
    next();
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export default authUser;
