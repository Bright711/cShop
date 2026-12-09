import { ClockFadingIcon, HeadsetIcon, SendIcon } from "lucide-react";
import gs_logo from "./gs_logo.jpg";
import upload_area from "./upload_area.svg";
import hero_model_img from "./hero_model_img.png";
import hero_product_img1 from "./hero_product_img1.png";
import hero_product_img2 from "./hero_product_img2.png";
import product_img1 from "./product_img1.png";
import profile_pic1 from "./profile_pic1.jpg";

export const assets = {
  upload_area,
  hero_model_img,
  hero_product_img1,
  hero_product_img2,
  gs_logo,
  product_img1,
  profile_pic1,
};

export const ourSpecsData = [
  {
    title: "Flexible payments",
    description: "Choose an available payment option at checkout, including M-Pesa or cash on delivery.",
    icon: SendIcon,
    accent: "#05DF72",
  },
  {
    title: "Order tracking",
    description: "View your order status and purchase history from your account.",
    icon: ClockFadingIcon,
    accent: "#FF8904",
  },
  {
    title: "Independent stores",
    description: "Explore products listed by independent sellers across the marketplace.",
    icon: HeadsetIcon,
    accent: "#A684FF",
  },
];
