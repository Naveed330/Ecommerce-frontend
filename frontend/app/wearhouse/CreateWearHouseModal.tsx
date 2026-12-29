
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Modal, Row, Col } from "react-bootstrap";
import Select from "react-select";
import axios from "axios";
import { City, Country } from "country-state-city";

import CommonInputField from "@/components/commonInputField/CommonInputField";
import CommonButton from "@/components/commonButton/CommonButton";
import { addWarehouse, getwearhouse } from "../redux/slices/wearhouseSlice";
import type { AppDispatch } from "../redux/store";

interface CreateWearHouseModalProps {
    setOpenWearHouseModal: React.Dispatch<React.SetStateAction<boolean>>;
    openWearHouseModal: boolean;
}

interface FormDataType {
    name: string;
    code: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    phone: string;
    status: string;
}

interface ErrorType {
    name: string;
    code: string;
    addressLine1: string;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    phone: string;
    status: string;
    image: string;
    coverImage: string;
}

interface SelectOption {
    value: string;
    label: string;
}

const statusOptions: SelectOption[] = [
    {
        value: "ACTIVE",
        label: "ACTIVE",
    },
    {
        value: "INACTIVE",
        label: "INACTIVE",
    },
];

const CreateWearHouseModal = ({
    setOpenWearHouseModal,
    openWearHouseModal,
}: CreateWearHouseModalProps) => {
    const token = useSelector((state: any) => state.auth?.user?.token);
    const dispatch = useDispatch<AppDispatch>()
    const [formData, setFormData] = useState<FormDataType>({
        name: "",
        code: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "",
        country: "",
        postalCode: "",
        phone: "",
        status: "ACTIVE",
    });

    const [errors, setErrors] = useState<ErrorType>({
        name: "",
        code: "",
        addressLine1: "",
        city: "",
        state: "",
        country: "",
        postalCode: "",
        phone: "",
        status: "",
        image: "",
        coverImage: "",
    });

    const [image, setImage] = useState<File | null>(null);
    const [coverImage, setCoverImage] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);

    /*
     * Countries
     */
    const countryOptions: SelectOption[] = useMemo(() => {
        return Country.getAllCountries()
            .map((country) => ({
                value: country.isoCode,
                label: country.name,
            }))
            .sort((a, b) => a.label.localeCompare(b.label));
    }, []);

    /*
     * Cities according to selected country
     */
    const cityOptions: SelectOption[] = useMemo(() => {
        if (!formData.country) {
            return [];
        }

        return (City.getCitiesOfCountry(formData.country) ?? [])
            .map((city) => ({
                value: city.name,
                label: city.name,
            }))
            .sort((a, b) => a.label.localeCompare(b.label));
    }, [formData.country]);


    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        if (value.trim()) {
            setErrors((prev) => ({
                ...prev,
                [name]: "",
            }));
        }
    };

    /*
     * Country change
     */
    const handleCountryChange = (selectedOption: SelectOption | null) => {
        const countryCode = selectedOption?.value || "";

        setFormData((prev) => ({
            ...prev,
            country: countryCode,
            city: "",
            state: "",
        }));

        setErrors((prev) => ({
            ...prev,
            country: countryCode ? "" : prev.country,
            city: "",
            state: "",
        }));
    };

    const handleCityChange = (selectedOption: SelectOption | null) => {
        const cityName = selectedOption?.value || "";

        if (!cityName || !formData.country) {
            setFormData((prev) => ({
                ...prev,
                city: "",
                state: "",
            }));

            return;
        }

        const selectedCity = City.getCitiesOfCountry(formData.country)?.find(
            (city) => city.name === cityName
        );

        setFormData((prev) => ({
            ...prev,
            city: cityName,
            state: selectedCity?.stateCode || "",
        }));

        setErrors((prev) => ({
            ...prev,
            city: cityName ? "" : prev.city,
            state: selectedCity?.stateCode ? "" : prev.state,
        }));
    };


    const handleStatusChange = (selectedOption: SelectOption | null) => {
        const value = selectedOption?.value || "";

        setFormData((prev) => ({
            ...prev,
            status: value,
        }));

        if (value) {
            setErrors((prev) => ({
                ...prev,
                status: "",
            }));
        }
    };


    const handleFileChange = (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const { name, files } = e.target;

        if (!files || files.length === 0) return;

        if (name === "image") {
            setImage(files[0]);

            setErrors((prev) => ({
                ...prev,
                image: "",
            }));
        }

        if (name === "coverImage") {
            setCoverImage(files[0]);

            setErrors((prev) => ({
                ...prev,
                coverImage: "",
            }));
        }
    };

    /*
     * Validation
     */
    const validateForm = () => {
        const newErrors: ErrorType = {
            name: "",
            code: "",
            addressLine1: "",
            city: "",
            state: "",
            country: "",
            postalCode: "",
            phone: "",
            status: "",
            image: "",
            coverImage: "",
        };

        if (!formData.name.trim()) {
            newErrors.name = "Warehouse Name is Required";
        }

        if (!formData.code.trim()) {
            newErrors.code = "Warehouse Code is Required";
        }

        if (!formData.addressLine1.trim()) {
            newErrors.addressLine1 = "Address Line 1 is Required";
        }

        if (!formData.country.trim()) {
            newErrors.country = "Country is Required";
        }

        if (!formData.city.trim()) {
            newErrors.city = "City is Required";
        }

        if (!formData.state.trim()) {
            newErrors.state = "State is Required";
        }

        if (!formData.postalCode.trim()) {
            newErrors.postalCode = "Postal Code is Required";
        }

        if (!formData.phone.trim()) {
            newErrors.phone = "Phone Number is Required";
        }

        if (!formData.status.trim()) {
            newErrors.status = "Status is Required";
        }

        setErrors(newErrors);

        return !Object.values(newErrors).some(
            (error) => error !== ""
        );
    };

    /*
     * Close and reset
     */
    const handleClose = () => {
        setOpenWearHouseModal(false);

        setFormData({
            name: "",
            code: "",
            addressLine1: "",
            addressLine2: "",
            city: "",
            state: "",
            country: "",
            postalCode: "",
            phone: "",
            status: "ACTIVE",
        });

        setErrors({
            name: "",
            code: "",
            addressLine1: "",
            city: "",
            state: "",
            country: "",
            postalCode: "",
            phone: "",
            status: "",
            image: "",
            coverImage: "",
        });

        setImage(null);
        setCoverImage(null);
    };

    /*
     * Submit
     */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        try {
            setLoading(true);

            const data = new FormData();

            data.append("name", formData.name.trim());
            data.append("code", formData.code.trim());

            const selectedCountry = Country.getCountryByCode(
                formData.country
            );

            const address = {
                addressLine1: formData.addressLine1.trim(),
                addressLine2: formData.addressLine2.trim(),
                city: formData.city.trim(),
                state: formData.state.trim(),
                country: selectedCountry?.name || formData.country,
                postalCode: formData.postalCode.trim(),
            };

            data.append("address", JSON.stringify(address));

            data.append("phone", formData.phone.trim());
            data.append("status", formData.status);

            if (image) {
                data.append("image", image);
            }

            if (coverImage) {
                data.append("coverImage", coverImage);
            }

            const response = await axios.post(
                `${process.env.NEXT_PUBLIC_API_URL}/warehouses`,
                data,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );
            // Add the returned warehouse directly; fall back to a refetch if the API didn't return it.
            if (response.data?.warehouse?._id) {
                dispatch(addWarehouse(response.data.warehouse));
            } else {
                dispatch(getwearhouse());
            }
            handleClose();
        } catch (error: any) {
            console.error("Create warehouse error:", error);

            alert(
                error?.response?.data?.message ||
                error?.message ||
                "Something went wrong"
            );
        } finally {
            setLoading(false);
        }
    };

    const selectedStatus =
        statusOptions.find(
            (option) => option.value === formData.status
        ) || null;

    const selectedCountry =
        countryOptions.find(
            (option) => option.value === formData.country
        ) || null;

    const selectedCity =
        cityOptions.find(
            (option) => option.value === formData.city
        ) || null;

    return (
        <Modal
            show={openWearHouseModal}
            onHide={handleClose}
            centered
            size="lg"
        >
            <Modal.Header closeButton>
                <Modal.Title>Create Warehouse</Modal.Title>
            </Modal.Header>

            <form onSubmit={handleSubmit}>
                <Modal.Body>
                    <Row className="g-3">

                        {/* Warehouse Name */}
                        <Col md={6}>
                            <CommonInputField
                                label="Warehouse Name"
                                name="name"
                                type="text"
                                placeholder="Enter warehouse name"
                                value={formData.name}
                                onChange={handleChange}
                            />

                            {errors.name && (
                                <div className="text-danger small mt-1">
                                    {errors.name}
                                </div>
                            )}
                        </Col>

                        {/* Warehouse Code */}
                        <Col md={6}>
                            <CommonInputField
                                label="Warehouse Code"
                                name="code"
                                type="text"
                                placeholder="Enter warehouse code"
                                value={formData.code}
                                onChange={handleChange}
                            />

                            {errors.code && (
                                <div className="text-danger small mt-1">
                                    {errors.code}
                                </div>
                            )}
                        </Col>

                        {/* Address Line 1 */}
                        <Col md={6}>
                            <CommonInputField
                                label="Address Line 1"
                                name="addressLine1"
                                type="text"
                                placeholder="Enter address line 1"
                                value={formData.addressLine1}
                                onChange={handleChange}
                            />

                            {errors.addressLine1 && (
                                <div className="text-danger small mt-1">
                                    {errors.addressLine1}
                                </div>
                            )}
                        </Col>

                        {/* Address Line 2 */}
                        <Col md={6}>
                            <CommonInputField
                                label="Address Line 2"
                                name="addressLine2"
                                type="text"
                                placeholder="Enter address line 2"
                                value={formData.addressLine2}
                                onChange={handleChange}
                            />
                        </Col>

                        {/* Country */}
                        <Col md={6}>
                            <label className="form-label">
                                Country
                            </label>

                            <Select<SelectOption>
                                options={countryOptions}
                                value={selectedCountry}
                                onChange={handleCountryChange}
                                placeholder="Select country"
                                isClearable
                                isSearchable
                                classNamePrefix="warehouse-country"
                            />

                            {errors.country && (
                                <div className="text-danger small mt-1">
                                    {errors.country}
                                </div>
                            )}
                        </Col>

                        {/* City */}
                        <Col md={6}>
                            <label className="form-label">
                                City
                            </label>

                            <Select<SelectOption>
                                options={cityOptions}
                                value={selectedCity}
                                onChange={handleCityChange}
                                placeholder={
                                    formData.country
                                        ? "Select city"
                                        : "Select country first"
                                }
                                isClearable
                                isSearchable
                                isDisabled={!formData.country}
                                classNamePrefix="warehouse-city"
                            />

                            {errors.city && (
                                <div className="text-danger small mt-1">
                                    {errors.city}
                                </div>
                            )}
                        </Col>

                        {/* State */}
                        <Col md={6}>
                            <CommonInputField
                                label="State"
                                name="state"
                                type="text"
                                placeholder="State"
                                value={formData.state}
                                onChange={handleChange}
                            />

                            {errors.state && (
                                <div className="text-danger small mt-1">
                                    {errors.state}
                                </div>
                            )}
                        </Col>

                        {/* Postal Code */}
                        <Col md={6}>
                            <CommonInputField
                                label="Postal Code"
                                name="postalCode"
                                type="text"
                                placeholder="Enter postal code"
                                value={formData.postalCode}
                                onChange={handleChange}
                            />

                            {errors.postalCode && (
                                <div className="text-danger small mt-1">
                                    {errors.postalCode}
                                </div>
                            )}
                        </Col>

                        {/* Phone */}
                        <Col md={6}>
                            <CommonInputField
                                label="Phone"
                                name="phone"
                                type="text"
                                placeholder="Enter phone number"
                                value={formData.phone}
                                onChange={handleChange}
                            />

                            {errors.phone && (
                                <div className="text-danger small mt-1">
                                    {errors.phone}
                                </div>
                            )}
                        </Col>

                        {/* Status */}
                        <Col md={6}>
                            <label className="form-label">
                                Status
                            </label>

                            <Select<SelectOption>
                                options={statusOptions}
                                value={selectedStatus}
                                onChange={handleStatusChange}
                                placeholder="Select status"
                                isClearable={false}
                                isSearchable={false}
                                classNamePrefix="warehouse-status"
                            />

                            {errors.status && (
                                <div className="text-danger small mt-1">
                                    {errors.status}
                                </div>
                            )}
                        </Col>

                        {/* Warehouse Image */}
                        <Col md={6}>
                            <CommonInputField
                                label="Warehouse Image"
                                name="image"
                                type="file"
                                onChange={handleFileChange}
                            />

                            {errors.image && (
                                <div className="text-danger small mt-1">
                                    {errors.image}
                                </div>
                            )}
                        </Col>

                        {/* Cover Image */}
                        <Col md={6}>
                            <CommonInputField
                                label="Cover Image"
                                name="coverImage"
                                type="file"
                                onChange={handleFileChange}
                            />

                            {errors.coverImage && (
                                <div className="text-danger small mt-1">
                                    {errors.coverImage}
                                </div>
                            )}
                        </Col>
                    </Row>
                </Modal.Body>

                <Modal.Footer style={{ border: "none" }}>
                    <div className="role-modal-actions">
                        <CommonButton
                            type="button"
                            className="role-btn role-btn-close"
                            onClick={handleClose}
                            disabled={loading}
                        >
                            Close
                        </CommonButton>

                        <CommonButton
                            type="submit"
                            className="role-btn role-btn-create"
                            disabled={loading}
                        >
                            {loading
                                ? "Creating..."
                                : "Create Warehouse"}
                        </CommonButton>
                    </div>
                </Modal.Footer>
            </form>
        </Modal>
    );
};

export default CreateWearHouseModal;

