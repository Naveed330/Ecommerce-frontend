
"use client";

import React, { useState } from "react";
import { Modal, Form } from "react-bootstrap";
import { FaCheck, FaTimes } from "react-icons/fa";
import axios from "axios";

import CommonInputField from "@/components/commonInputField/CommonInputField";
import CommonButton from "@/components/commonButton/CommonButton";
import "./createAttributesModal.css";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../redux/store";
import { getAttributes } from "../redux/slices/attributeSlice";

interface CreateAttibutesModalProps {
    setOpenAttributesModal: React.Dispatch<
        React.SetStateAction<boolean>
    >;
    openAttributesModal: boolean;
}

const CreateAttibutesModal: React.FC<CreateAttibutesModalProps> = ({
    setOpenAttributesModal,
    openAttributesModal,
}) => {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [type, setType] = useState("");
    const [unit, setUnit] = useState("");
    const token = useSelector(
        (state: RootState) => state.auth?.user?.token
    );
    const dispatch = useDispatch<AppDispatch>();

    const [optionInput, setOptionInput] = useState("");
    const [options, setOptions] = useState<string[]>([]);

    const [isSubmitting, setIsSubmitting] = useState(false);

    const typeOptions = [
        { label: "Select", value: "select" },
        { label: "Multiselect", value: "multiselect" },
        { label: "Text", value: "text" },
        { label: "Number", value: "number" },
        { label: "Boolean", value: "boolean" },
        { label: "Date", value: "date" },
    ];

    const handleClose = () => {
        setOpenAttributesModal(false);

        setName("");
        setDescription("");
        setType("");
        setUnit("");
        setOptionInput("");
        setOptions([]);
    };

    const handleAddOption = () => {
        const trimmedOption = optionInput.trim();

        if (!trimmedOption) return;

        const alreadyExists = options.some(
            (option) =>
                option.toLowerCase() ===
                trimmedOption.toLowerCase()
        );

        if (alreadyExists) {
            setOptionInput("");
            return;
        }

        setOptions((prev) => [...prev, trimmedOption]);
        setOptionInput("");
    };

    const handleRemoveOption = (optionToRemove: string) => {
        setOptions((prev) =>
            prev.filter((option) => option !== optionToRemove)
        );
    };

    const handleOptionKeyDown = (
        event: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (event.key === "Enter") {
            event.preventDefault();
            handleAddOption();
        }
    };

    const handleTypeChange = (
        event: React.ChangeEvent<HTMLSelectElement>
    ) => {
        const selectedType = event.target.value;

        setType(selectedType);

        if (
            selectedType !== "select" &&
            selectedType !== "multiselect"
        ) {
            setOptions([]);
            setOptionInput("");
        }
    };

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        try {
            setIsSubmitting(true);

            const payload = {
                name: name.trim(),
                description: description.trim(),
                type,
                unit: unit.trim(),
                options:
                    type === "select" || type === "multiselect"
                        ? options
                        : [],
            };

            await axios.post(
                `${process.env.NEXT_PUBLIC_API_URL}/product-attributes`,
                payload,
                    {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            dispatch(getAttributes());
            handleClose();
        } catch (error) {
            console.error(
                "Error creating product attribute:",
                error
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal
            show={openAttributesModal}
            onHide={handleClose}
            centered
            size="lg"
            backdrop="static"
        >
            <Form onSubmit={handleSubmit}>
                <Modal.Header closeButton>
                    <Modal.Title>
                        Create Product Attribute
                    </Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <div className="row g-3">

                        <div className="col-md-6">
                            <CommonInputField
                                label="Attribute Name"
                                type="text"
                                placeholder="Enter attribute name"
                                value={name}
                                onChange={(
                                    event: React.ChangeEvent<HTMLInputElement>
                                ) =>
                                    setName(event.target.value)
                                }
                                required
                            />
                        </div>

                        <div className="col-md-6">
                            <CommonInputField
                                label="Unit"
                                type="text"
                                placeholder="e.g. kg, cm, litre"
                                value={unit}
                                onChange={(
                                    event: React.ChangeEvent<HTMLInputElement>
                                ) =>
                                    setUnit(event.target.value)
                                }
                            />
                        </div>

                        <div className="col-md-6">
                            <Form.Group>
                                <Form.Label>
                                    Attribute Type
                                </Form.Label>

                                <Form.Select
                                    value={type}
                                    onChange={handleTypeChange}
                                    required
                                >
                                    <option value="">
                                        Select attribute type
                                    </option>

                                    {typeOptions.map((item) => (
                                        <option
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </div>

                        <div className="col-md-6">
                            <CommonInputField
                                label="Description"
                                type="text"
                                placeholder="Enter attribute description"
                                value={description}
                                onChange={(
                                    event: React.ChangeEvent<HTMLInputElement>
                                ) =>
                                    setDescription(
                                        event.target.value
                                    )
                                }
                            />
                        </div>

                        {(type === "select" ||
                            type === "multiselect") && (
                                <div className="col-12">
                                    <div className="attribute-options-wrapper">
                                        <div className="d-flex align-items-end gap-2">
                                            <div className="flex-grow-1">
                                                <CommonInputField
                                                    label="Add Option"
                                                    type="text"
                                                    placeholder="Enter option e.g. Red"
                                                    value={optionInput}
                                                    onChange={(
                                                        event: React.ChangeEvent<HTMLInputElement>
                                                    ) =>
                                                        setOptionInput(
                                                            event.target.value
                                                        )
                                                    }
                                                    onKeyDown={
                                                        handleOptionKeyDown
                                                    }
                                                />
                                            </div>

                                            <div className="mb-1">
                                                <CommonButton
                                                    type="button"
                                                    variant="dark"
                                                    onClick={
                                                        handleAddOption
                                                    }
                                                    disabled={
                                                        !optionInput.trim()
                                                    }
                                                >
                                                    Add Option
                                                </CommonButton>
                                            </div>
                                        </div>

                                        {options.length > 0 && (
                                            <div className="mt-3">
                                                <Form.Label>
                                                    Added Options
                                                </Form.Label>

                                                <div className="d-flex flex-column gap-2">
                                                    {options.map(
                                                        (option) => (
                                                            <div
                                                                key={option}
                                                                className="attribute-option-item"
                                                            >
                                                                <div className="d-flex align-items-center gap-2">
                                                                    <span className="attribute-option-check">
                                                                        <FaCheck />
                                                                    </span>

                                                                    <span className="attribute-option-name">
                                                                        {option}
                                                                    </span>
                                                                </div>

                                                                <button
                                                                    type="button"
                                                                    className="attribute-option-remove"
                                                                    onClick={() =>
                                                                        handleRemoveOption(
                                                                            option
                                                                        )
                                                                    }
                                                                >
                                                                    <FaTimes />
                                                                </button>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                    </div>
                </Modal.Body>

                <Modal.Footer>

                         <div className="role-modal-actions">
                    <CommonButton
                        type="button"
                        className="role-btn role-btn-close"
                        onClick={handleClose}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </CommonButton>

                    <CommonButton
                        type="submit"
                       className="role-btn role-btn-create"
                        disabled={isSubmitting}
                    >
                        {isSubmitting
                            ? "Creating..."
                            : "Create Attribute"}
                    </CommonButton>
                         </div>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default CreateAttibutesModal;

