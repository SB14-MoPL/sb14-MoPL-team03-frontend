import {Component, type ReactNode} from 'react';
import {Outlet, useLocation} from 'react-router';
import {Empty} from '@/components/ui/StateMessage';

interface Props {
  /** 바뀌면 오류를 지우고 다시 그린다. */
  locationKey: string;
  children: ReactNode;
}

class ErrorBoundary extends Component<Props, {hasError: boolean}> {
  override state = {hasError: false};

  static getDerivedStateFromError() {
    return {hasError: true};
  }

  override componentDidUpdate(previousProps: Props, previousState: {hasError: boolean}) {
    if (previousState.hasError && previousProps.locationKey !== this.props.locationKey) {
      this.setState({hasError: false});
    }
  }

  override render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role='alert'>
        <Empty>화면을 표시하지 못했습니다. 다른 메뉴로 이동하거나 새로고침해 주세요.</Empty>
      </div>
    );
  }
}

/** Outlet 대신 쓴다. 화면을 그리다 오류가 나도 헤더와 메뉴는 남고, 다른 화면으로 이동하면 회복한다. */
export default function PageOutlet() {
  const {key} = useLocation();
  return (
    <ErrorBoundary locationKey={key}>
      <Outlet />
    </ErrorBoundary>
  );
}
