import { Link } from "react-router-dom";

export default function BrandLink({ className, to = "/", label }) {
    return (
        <Link to={to} className={className} aria-label={label}>
            <img className="brand-mark" src="/meetme-logo-192.png" width="36" height="36" alt="" />
            MeetMe
        </Link>
    );
}
