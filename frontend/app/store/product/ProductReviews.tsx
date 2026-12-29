"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSelector } from "react-redux";
import { FiCheckCircle, FiStar } from "react-icons/fi";
import { RatingStars } from "../components/ProductSection/ProductCard";
import { useLocale } from "../locale/LocaleContext";
import type { RootState } from "@/app/redux/store";
import { apiErrorMessage, fetchReviews, submitReview, type ReviewsResponse } from "../lib/storeApi";

type ReviewSort = "newest" | "highest" | "lowest";

export default function ProductReviews({ slug, summaryKey }: { slug: string; summaryKey: string }) {
    const { t, language } = useLocale();
    const token = useSelector((state: RootState) => state.storeCustomer.token);
    const [sort, setSort] = useState<ReviewSort>("newest");
    const [ratingFilter, setRatingFilter] = useState<number | null>(null);
    const [page, setPage] = useState(1);
    const [refresh, setRefresh] = useState(0);
    const [data, setData] = useState<{ key: string; value: ReviewsResponse | null }>({ key: "", value: null });

    const [formOpen, setFormOpen] = useState(false);
    const [rating, setRating] = useState(5);
    const [title, setTitle] = useState("");
    const [comment, setComment] = useState("");
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [thanks, setThanks] = useState(false);

    const requestKey = JSON.stringify([slug, sort, ratingFilter, page, token, refresh, summaryKey]);

    useEffect(() => {
        let cancelled = false;
        fetchReviews(slug, { sort, page, ...(ratingFilter ? { rating: ratingFilter } : {}) }, token).then(
            (value) => {
                if (!cancelled) setData({ key: requestKey, value });
            },
            () => {
                if (!cancelled) setData({ key: requestKey, value: null });
            },
        );
        return () => {
            cancelled = true;
        };
    }, [slug, sort, ratingFilter, page, token, requestKey]);

    const reviews = data.value;
    const summary = reviews?.summary;
    const dateFormat = new Intl.DateTimeFormat(language === "ar" ? "ar-AE-u-nu-latn" : "en-GB", { dateStyle: "long" });

    const openForm = () => {
        const mine = reviews?.myReview;
        setRating(mine?.rating ?? 5);
        setTitle(mine?.title ?? "");
        setComment(mine?.comment ?? "");
        setFormError(null);
        setThanks(false);
        setFormOpen(true);
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!token || saving) return;
        setSaving(true);
        setFormError(null);
        try {
            await submitReview(slug, { rating, title: title.trim(), comment: comment.trim() }, token);
            setFormOpen(false);
            setThanks(true);
            setPage(1);
            setRefresh((value) => value + 1);
        } catch (error) {
            setFormError(apiErrorMessage(error));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="store-reviews store-pdp-reviews" id="reviews">
            <h2 className="store-reviews-title">{t("product.ratingReviews")}</h2>

            <div className="store-pdp-reviews-layout">
                <aside className="store-pdp-review-summary">
                    {summary && summary.count > 0 ? (
                        <>
                            <p className="store-pdp-review-average">
                                <RatingStars rating={summary.average} size={18} />
                                <strong>{t("product.ratingOutOf", { rating: summary.average.toFixed(1) })}</strong>
                            </p>
                            <p className="store-pdp-review-count">{t("product.globalRatings", { count: summary.count })}</p>
                            <ul className="store-pdp-histogram">
                                {[5, 4, 3, 2, 1].map((star) => {
                                    const count = summary.distribution[String(star)] ?? 0;
                                    const share = summary.count ? Math.round((count / summary.count) * 100) : 0;
                                    return (
                                        <li key={star}>
                                            <button
                                                type="button"
                                                className={ratingFilter === star ? "is-active" : undefined}
                                                onClick={() => {
                                                    setRatingFilter(ratingFilter === star ? null : star);
                                                    setPage(1);
                                                }}
                                                disabled={count === 0}
                                            >
                                                <span>{t("product.stars", { count: star })}</span>
                                                <span className="store-pdp-bar">
                                                    <span style={{ width: `${share}%` }} />
                                                </span>
                                                <span>{share}%</span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    ) : (
                        <p className="store-pdp-review-count">{t("product.noReviews")}</p>
                    )}

                    <div className="store-pdp-review-cta">
                        {token && (
                            <button type="button" className="store-outline-btn" onClick={openForm}>
                                {reviews?.myReview ? t("product.editReview") : t("product.writeReview")}
                            </button>
                        )}
                        {thanks && (
                            <p className="store-pdp-review-thanks" role="status">
                                <FiCheckCircle aria-hidden="true" /> {t("product.reviewThanks")}
                            </p>
                        )}
                    </div>

                    {formOpen && (
                        <form className="store-pdp-review-form" onSubmit={submit}>
                            <div className="store-pdp-star-input" role="radiogroup" aria-label={t("category.customerRating")}>
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        role="radio"
                                        aria-checked={rating === star}
                                        aria-label={t("product.stars", { count: star })}
                                        className={star <= rating ? "is-on" : undefined}
                                        onClick={() => setRating(star)}
                                    >
                                        <FiStar size={24} aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                            <label>
                                <span>{t("product.reviewTitle")}</span>
                                <input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
                            </label>
                            <label>
                                <span>{t("product.reviewComment")}</span>
                                <textarea
                                    required
                                    minLength={3}
                                    maxLength={2000}
                                    rows={4}
                                    value={comment}
                                    onChange={(event) => setComment(event.target.value)}
                                />
                            </label>
                            {formError && (
                                <p className="store-form-error" role="alert">
                                    {formError}
                                </p>
                            )}
                            <div className="store-pdp-review-actions">
                                <button type="button" className="store-outline-btn" onClick={() => setFormOpen(false)}>
                                    {t("common.cancel")}
                                </button>
                                <button type="submit" className="store-solid-btn" disabled={saving}>
                                    {saving ? t("common.loading") : t("product.reviewSubmit")}
                                </button>
                            </div>
                        </form>
                    )}
                </aside>

                <div className="store-pdp-review-list">
                    {summary && summary.count > 0 && (
                        <div className="store-pdp-review-toolbar">
                            <select
                                value={sort}
                                onChange={(event) => {
                                    setSort(event.target.value as ReviewSort);
                                    setPage(1);
                                }}
                                aria-label="Sort reviews"
                            >
                                <option value="newest">{t("product.sortNewest")}</option>
                                <option value="highest">{t("product.sortHighest")}</option>
                                <option value="lowest">{t("product.sortLowest")}</option>
                            </select>
                        </div>
                    )}

                    {reviews?.reviews.map((review) => (
                        <article className="store-review-card store-pdp-review" key={review._id}>
                            <div className="store-review-head">
                                <span className="store-pdp-avatar" aria-hidden="true">
                                    {review.authorName.charAt(0).toUpperCase()}
                                </span>
                                <div>
                                    <p className="store-review-name">{review.authorName}</p>
                                    <p className="store-pdp-review-stars">
                                        <RatingStars rating={review.rating} size={13} />
                                        {review.title && <strong>{review.title}</strong>}
                                    </p>
                                </div>
                            </div>
                            <span className="store-review-date">
                                {t("product.postedOn", { date: dateFormat.format(new Date(review.createdAt)) })}
                                {review.isVerifiedPurchase && (
                                    <span className="store-pdp-verified"> · {t("product.verifiedPurchase")}</span>
                                )}
                            </span>
                            <p className="store-review-text">{review.comment}</p>
                        </article>
                    ))}

                    {reviews && reviews.totalPages > 1 && (
                        <nav className="store-pagination" aria-label="Review pages">
                            {Array.from({ length: reviews.totalPages }, (_, index) => index + 1).map((number) => (
                                <button
                                    key={number}
                                    type="button"
                                    className={number === page ? "is-active" : undefined}
                                    aria-current={number === page ? "page" : undefined}
                                    onClick={() => setPage(number)}
                                >
                                    {number}
                                </button>
                            ))}
                        </nav>
                    )}
                </div>
            </div>
        </div>
    );
}
