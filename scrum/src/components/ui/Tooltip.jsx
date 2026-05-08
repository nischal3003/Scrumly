import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

export function Tooltip({ text, children, position = "right" }) {
    const [isHovered, setIsHovered] = useState(false);
    const [coords, setCoords] = useState({});
    const targetRef = useRef(null);

    // Using layout effect or normal effect to calculate coordinates
    useEffect(() => {
        if (isHovered && targetRef.current) {
            const rect = targetRef.current.getBoundingClientRect();
            // Calculate center points
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            let pos = {};
            if (position === "top") {
                pos = { left: centerX, bottom: window.innerHeight - rect.top + 8, transform: "translateX(-50%)" };
            } else if (position === "bottom") {
                pos = { left: centerX, top: rect.bottom + 8, transform: "translateX(-50%)" };
            } else if (position === "left") {
                pos = { top: centerY, right: window.innerWidth - rect.left + 8, transform: "translateY(-50%)" };
            } else if (position === "right") {
                pos = { top: centerY, left: rect.right + 14, transform: "translateY(-50%)" };
            }
            setCoords(pos);
        }
    }, [isHovered, position]);

    if (!text) return children;

    const tooltipContent = isHovered ? (
        <div style={{
            position: 'fixed',
            ...coords,
            background: '#1F2937',
            color: '#F8FAFC',
            padding: '6px 10px',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 500,
            whiteSpace: 'nowrap',
            zIndex: 999999,
            pointerEvents: 'none',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
        }}>
            {text}
            {/* Small triangle arrow pointer */}
            <div style={{
                position: 'absolute',
                width: '0',
                height: '0',
                borderStyle: 'solid',
                ...(position === 'right' ? { left: '-4px', top: '50%', transform: 'translateY(-50%)', borderWidth: '4px 5px 4px 0', borderColor: 'transparent #1F2937 transparent transparent' } :
                    position === 'left' ? { right: '-4px', top: '50%', transform: 'translateY(-50%)', borderWidth: '4px 0 4px 5px', borderColor: 'transparent transparent transparent #1F2937' } :
                        position === 'top' ? { bottom: '-4px', left: '50%', transform: 'translateX(-50%)', borderWidth: '5px 4px 0 4px', borderColor: '#1F2937 transparent transparent transparent' } :
                            { top: '-4px', left: '50%', transform: 'translateX(-50%)', borderWidth: '0 4px 5px 4px', borderColor: 'transparent transparent #1F2937 transparent' })
            }} />
        </div>
    ) : null;

    // Clone the child to attach events without adding a wrapper DOM node
    const child = React.Children.only(children);
    const clonedChild = React.cloneElement(child, {
        ref: targetRef,
        onMouseEnter: (e) => {
            setIsHovered(true);
            if (child.props.onMouseEnter) child.props.onMouseEnter(e);
        },
        onMouseLeave: (e) => {
            setIsHovered(false);
            if (child.props.onMouseLeave) child.props.onMouseLeave(e);
        }
    });

    return (
        <React.Fragment>
            {clonedChild}
            {tooltipContent && typeof document !== "undefined" ? createPortal(tooltipContent, document.body) : null}
        </React.Fragment>
    );
}
