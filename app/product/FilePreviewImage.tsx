"use client";

import React, { useEffect, useMemo } from "react";

const FilePreviewImage = ({ file, alt }: { file: File; alt: string }) => {
    const previewUrl = useMemo(
        () => (typeof window === "undefined" ? "" : URL.createObjectURL(file)),
        [file]
    );

    useEffect(
        () => () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        },
        [previewUrl]
    );

    if (!previewUrl) return null;

    // next/image can't optimize local blob: previews, so a plain img is intended here.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={previewUrl} alt={alt} />;
};

export default FilePreviewImage;
