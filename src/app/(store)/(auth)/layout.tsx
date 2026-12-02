import Image from "next/image";
import { authPhoto } from "@/lib/editorial";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[44rem] lg:grid-cols-2">
      <div className="relative hidden lg:block"><Image src={authPhoto.image} alt={authPhoto.alt} fill sizes="50vw" loading="eager" className="object-cover object-[50%_30%]" /></div>
      <div className="mx-auto flex w-full max-w-lg flex-col justify-center px-4 py-16 sm:px-8">{children}</div>
    </div>
  );
}
