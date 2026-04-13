
"use client"

import { useEffect, useState } from 'react';
import SectionClientWrapper from '@/components/section/SectionClientWrapper';
import ForensicChatBot from '@/components/section/ForensicChatBot';
import { useGlobalLoading } from '@/context/GlobalLoadingContext';
import { useSectionModal } from '@/context/SectionContext';

function ForensicPageInner() {
  const { setLoading } = useGlobalLoading();
  const { data, setModalData } = useSectionModal();          // currently selected section data
  const [isLoaded, setIsLoaded] = useState(false);

  // Clear any section selected on another page when landing here
  useEffect(() => {
    setModalData([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setIsLoaded(true);
      setLoading(false);
    }, 1000);
    return () => {
      clearTimeout(timer);
      setLoading(false);
    };
  }, [setLoading]);

  // `data` is the array of rows for the selected point; use the first row as context
  const sectionRow = data?.[0] ?? null;

  return (
    <>
      <SectionClientWrapper
        title="Forensic Evaluations"
        modalTitle="Forensic Evaluations"
        useSplitSearch={true}
      />
      {/* Floating AI chatbot — only on this page */}
      <ForensicChatBot sectionRow={sectionRow} />
    </>
  );
}

export default function ForensicEvaluationsPage() {
  return <ForensicPageInner />;
}
