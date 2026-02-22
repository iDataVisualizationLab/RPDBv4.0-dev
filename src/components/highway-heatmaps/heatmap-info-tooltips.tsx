'use client'

import React, { useState, useRef, useEffect } from 'react'

interface InfoTooltipProps {
  ariaLabel?: string
  children: React.ReactNode
  size?: 'sm' | 'lg' | 'wide'
  panelClassName?: string
  placement?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'bottom-center'
  tall?: boolean
  lean?: boolean
}

/**
 * Click-toggle tooltip/popover with a "?" icon.
 * Wider version with vertical scroll and no horizontal scroll.
 */
const InfoTooltip: React.FC<InfoTooltipProps> = ({
  ariaLabel = 'More info',
  children,
  size = 'wide',
  panelClassName = '',
  placement = 'bottom-right',
  tall = true,
  lean = false,
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Width presets — now *much* wider
  const sizeClass =
    size === 'sm'
      ? 'w-64'
      : size === 'lg'
        ? 'w-96'
        : 'w-auto max-w-[95vw] md:max-w-[70rem]' // 70rem ≈ 1120px wide

  const heightClass = tall
    ? 'max-h-[80vh] overflow-y-auto overflow-x-hidden overscroll-contain'
    : 'max-h-none overflow-visible overflow-x-hidden'

  const placementClass =
    placement === 'bottom-right'
      ? 'right-0 top-full mt-2 translate-x-0'
      : placement === 'bottom-left'
        ? 'left-0 top-full mt-2 -translate-x-0'
        : placement === 'top-right'
          ? 'right-0 bottom-full mb-2 translate-x-0'
          : placement === 'top-left'
            ? 'left-0 bottom-full mb-2 -translate-x-0'
            : 'left-1/2 top-full mt-2 -translate-x-1/2'

  return (
    <div className="relative inline-flex items-center" ref={containerRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-5 h-5 rounded-full border text-xs font-bold
                   flex items-center justify-center 
                   focus:outline-none cursor-pointer transition-colors
                   ${isOpen
            ? 'bg-gray-600 text-white border-gray-600'
            : 'border-gray-300 text-gray-600 hover:bg-gray-100'
          }`}
        tabIndex={0}
      >
        ?
      </button>

      {/* Tooltip bubble */}
      {isOpen && (
        <div
          role="tooltip"
          className={[
            'absolute z-50 block',  // Always block when rendered conditionally
            'rounded-md bg-white shadow-lg',
            'pointer-events-auto whitespace-normal',
            'break-words [word-break:anywhere]',
            lean ? '' : 'border border-gray-200 p-5', // Conditionally apply border and padding
            sizeClass,
            heightClass,
            placementClass,
            panelClassName,
          ].join(' ')}
        >
          <div className="min-w-0">{children}</div>
        </div>
      )}
    </div>
  )
}

export default InfoTooltip
